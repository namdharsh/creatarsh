'use strict';
const {fields,ensure,digest,same}=require('../identity/validation');
const {Deal,Quote}=require('../annual/models');
const {entitlement}=require('../annual/service');
const {repository}=require('./repository');
const {selection,dependencies,record,batch,find,requireModule}=require('./validation');
const {posting,snapshot}=require('./ledger');

const limits={starter:{records:100,postings:500},team:{records:500,postings:2000}};
const required={stock:'stock',invoices:'sales',payments:'sales',expenses:'expenses'};
async function authorize(ctx,action) {
  const {business,member}=ctx;
  const {cap,access}=await plan(ctx.tx,business._id,action);
  const repo=repository(ctx);
  const {modules,version}=await repo.settings();
  return {repo,info:{modules,version,limits:cap,state:access.state,plan:access.plan,dependencies,
    writable:access.write&&member.role!=='viewer',owner:member.role==='owner'}};
}
async function plan(tx,businessId,action) {
  // Serialize writes and exports with refunds. tenant() also fences role changes.
  const deal=action==='read'?await Deal.findOne({businessId}).session(tx):
    await Deal.findOneAndUpdate({businessId},{$inc:{revision:1}},{session:tx});
  const quote=deal?.quoteId?await Quote.findOne({businessId,_id:deal.quoteId,version:deal.version}).session(tx):null;
  const access=entitlement(deal,quote);
  const cap=quote&&Object.hasOwn(limits,quote.plan)?limits[quote.plan]:null;
  ensure(cap && access[action],403,'NO_ENTITLEMENT');
  return {cap,access:{...access,plan:quote.plan}};
}
async function overview(ctx,exporting=false) {
  const {repo,info}=await authorize(ctx,exporting?'export':'read');
  const data=snapshot(await repo.records(),await repo.entries(),info.modules);
  if(exporting) await repo.log('export',ctx.business._id);
  return {...info,...data,currency:'INR',businessId:ctx.business._id};
}
async function checkImport(ctx,body) {
  fields(body,['rows']);
  const {repo,info}=await authorize(ctx,'write');
  const {items,errors}=batch(body.rows,info.modules,await repo.records(),info.limits.records);
  return {valid:!errors.length,errors,count:items.length};
}
async function execute(ctx,op,body) {
  fields(body,['requestId','data']);
  const {requestId:key,data}=body;
  ensure(typeof key==='string'&&/^[a-f0-9]{32}$/.test(key));
  ensure(data && typeof data==='object'&&!Array.isArray(data));
  const {repo,info}=await authorize(ctx,'write');
  const {modules,limits:cap,version}=info;
  if(required[op]) requireModule(modules,required[op]);
  const hash=digest(JSON.stringify([op,data]));
  const previous=await repo.previous(key);
  if(previous) {
    ensure(previous.digest===hash&&same(previous.actorId,ctx.user._id),409,'REQUEST_CONFLICT');
    return {ids:previous.ids,replay:true};
  }
  const done=ids=>repo.remember(key,hash,op,ids);
  if(op==='modules') {
    fields(data,['modules','version']);
    ensure(data.version===version,409,'STALE_RECORD');
    const setting=await repo.configure(selection(data.modules),version);
    return done([setting._id]);
  }
  const records=await repo.records();
  if(op==='import') {
    fields(data,['rows']);
    const {items,errors}=batch(data.rows,modules,records,cap.records);
    if(errors.length) return {errors,imported:0};
    const ids=[];
    for(const item of items) ids.push((await repo.create(item))._id);
    return done(ids);
  }
  if(op==='records') {
    const item=record(data,modules);
    ensure(!records.some(r=>r.code===item.code),409,'DUPLICATE_CODE');
    ensure(records.length<cap.records,409,'PLAN_LIMIT');
    return done([(await repo.create(item))._id]);
  }
  if(op==='revise') {
    fields(data,['recordId','revision','values']);
    const item=record(data.values,modules);
    const current=find(records,data.recordId,[item.kind]);
    ensure(current.revision===data.revision&&current.code===item.code,409,'STALE_RECORD');
    const {kind,code,...changes}=item;
    if(kind==='customer' && current.email!==changes.email) {
      ensure(info.owner,403,'ACCESS_DENIED');
      changes.emailEpoch=(current.emailEpoch||0)+1;
    }
    return done([(await repo.revise(current,changes))._id]);
  }
  const entries=await repo.entries();
  if(op!=='reverse') ensure(entries.filter(e=>e.kind!=='reversal').length<cap.postings,409,'PLAN_LIMIT');
  const entry=posting(op,data,records,entries,modules);
  return done([(await repo.post(entry))._id]);
}
module.exports={plan,overview,checkImport,execute};
