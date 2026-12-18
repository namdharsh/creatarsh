'use strict';
const {fields,text,email,ensure,Fault,id}=require('../identity/validation');
const dependencies={
  contacts:[],catalogue:[],stock:['catalogue'],sales:['contacts','stock'],
  expenses:['contacts'],reports:['sales','expenses']
};
const modules=Object.keys(dependencies);
function selection(input) {
  ensure(Array.isArray(input)&&input.length<=modules.length&&new Set(input).size===input.length);
  for(const key of input) {
    ensure(modules.includes(key));
    ensure(dependencies[key].every(k=>input.includes(k)),400,'MODULE_DEPENDENCY');
  }
  return input;
}
function integer(n,max=10000000000) {
  ensure(Number.isSafeInteger(n)&&n>0&&n<=max,400,'INVALID_AMOUNT');
  return n;
}
function moduleFor(kind) {
  if(['customer','supplier'].includes(kind)) return 'contacts';
  if(['product','service'].includes(kind)) return 'catalogue';
  if(['invoice','payment'].includes(kind)) return 'sales';
  if(kind==='expense') return 'expenses';
  if(kind==='stock') return 'stock';
  throw new Fault(400,'INVALID_KIND');
}
function requireModule(mods,key) {
  ensure(mods.includes(key),403,'MODULE_DISABLED');
}
function record(input,mods) {
  ensure(input && ['customer','supplier','product','service'].includes(input.kind),400,'INVALID_KIND');
  const {kind}=input;
  const group=moduleFor(kind);
  requireModule(mods,group);
  const common=['kind','code','name'];
  fields(input,common.concat(group==='contacts'?['phone','email','note']:['paise']));
  ensure(typeof input.code==='string'&&/^[A-Za-z0-9][A-Za-z0-9_-]{0,23}$/.test(input.code),400,'INVALID_CODE');
  const base={kind,code:input.code.toUpperCase(),name:text(input.name,100)};
  if(group==='catalogue') return {...base,paise:integer(input.paise,100000000)};
  const {phone='',email:address='',note=''}=input;
  ensure(typeof phone==='string'&&(!phone||/^\+?[0-9][0-9 ()-]{4,22}[0-9]$/.test(phone)),400,'INVALID_PHONE');
  return {...base,phone,email:address===''?'':email(address),note:note===''?'':text(note,300)};
}
function batch(rows,mods,existing,limit) {
  ensure(Array.isArray(rows)&&rows.length>0&&rows.length<=25,400,'INVALID_BATCH');
  const codes=new Set(existing.map(x=>x.code)),errors=[],items=[];
  rows.forEach((source,i)=>{
    try {
      const item=record(source,mods);
      ensure(!codes.has(item.code),409,'DUPLICATE_CODE');
      ensure(existing.length+items.length<limit,409,'PLAN_LIMIT');
      items.push(item);
      codes.add(item.code);
    } catch(e) {
      if(!(e instanceof Fault)) throw e;
      errors.push({row:i+1,code:e.message});
    }
  });
  return {errors,items};
}
function find(records,value,kinds) {
  const key=id(value);
  return ensure(records.find(r=>String(r._id)===key&&kinds.includes(r.kind)),404,'REFERENCE_NOT_FOUND');
}
module.exports={selection,modules,dependencies,integer,moduleFor,requireModule,record,batch,find};
