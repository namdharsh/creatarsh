'use strict';
const {Record}=require('../operations/models');
const {Link,Request,Notice}=require('./models');
const {invoices,current}=require('./repository');
const {answers,transitions,stats}=require('./schema');
const {publicInfo}=require('./studio');
const {ensure,fields,id,digest}=require('../identity/validation');

async function queue(repo) {
  const {tx,filter,modules,config}=repo;
  ensure(config,409,'NO_PUBLICATION');
  const customers=await Record.find({...filter,kind:'customer'}).select('name code email revision').session(tx).lean();
  const links=await Link.find(filter).select('contactId state grants consent expires').session(tx).lean();
  const rows=await Request.find({...filter,module:{$in:modules}}).sort({createdAt:-1}).session(tx).lean();
  const notices=await Notice.find(filter).select('requestId status').session(tx).lean();
  const approved=new Set(notices.map(n=>n.requestId+'-'+n.status));
  const opted=new Map(links.filter(l=>l.state==='active'&&l.consent&&l.grants.includes('notifications')).map(l=>[String(l._id),l.grants]));
  return {customers,links,modules,writable:repo.access.write,forms:config.forms.filter(f=>modules.includes(f.module)),
    rows:rows.map(r=>({...r,next:transitions(r),mayNotify:modules.includes('notifications')&&
      Boolean(opted.get(String(r.linkId))?.includes(r.module))&&!approved.has(r._id+'-'+r.status)})),...stats(config,rows)};
}
async function view(repo) {
  const {config,modules,link,own,tx}=repo;
  const rows=await Request.find({...own,module:{$in:modules}})
    .select('module status answers createdAt item.name item.quantity item.unitPaise slot version')
    .sort({createdAt:-1}).session(tx).lean();
  const notifications=modules.includes('notifications');
  const notices=notifications&&link.consent?await Notice.find({...own,module:{$in:modules}})
    .select('module requestId status createdAt').sort({createdAt:-1}).session(tx).lean():[];
  const catalogue=modules.includes('orders')?await Record.find({...repo.filter,kind:{$in:['product','service']}})
    .select('name paise revision kind').sort({name:1}).session(tx).lean():[];
  return {page:publicInfo(config,modules),version:repo.page.live,writable:repo.access.write,
    notifications,consent:link.consent,notices,rows,catalogue,forms:config.forms.filter(f=>modules.includes(f.module)),
    invoices:modules.includes('invoices')?await invoices(repo):[]};
}
async function submit(repo,body) {
  const {tx,config,modules,own,link}=repo;
  const {module,version,requestKey}=body;
  const form=config.forms.find(f=>f.module===module);
  ensure(form&&modules.includes(module),403,'MODULE_DISABLED');
  const extra=module==='orders'?['itemId','revision','quantity']:module==='appointments'?['slot']:[];
  fields(body,['module','version','requestKey','values',...extra]);
  ensure(typeof requestKey==='string'&&/^[a-f0-9]{32}$/.test(requestKey));
  const hash=digest(JSON.stringify(body));
  const old=await Request.findOne({...own,requestKey}).session(tx);
  if(old) {
    ensure(old.hash===hash,409,'REQUEST_CONFLICT');
    return {id:old._id,replay:true};
  }
  ensure(version===repo.page.live,409,'STALE_VERSION');
  const data={linkId:link._id,contactId:link.contactId,module,version,requestKey,hash,
    workflow:form.workflow,status:'pending',answers:answers(form,body.values)};
  if(module==='orders') {
    const item=await Record.findOne({...repo.filter,_id:id(body.itemId),kind:{$in:['product','service']}}).session(tx);
    ensure(item,404,'NOT_FOUND');
    ensure(item.revision===body.revision,409,'STALE_RECORD');
    ensure(Number.isSafeInteger(body.quantity)&&body.quantity>0&&body.quantity<=100);
    data.item={id:item._id,unitPaise:item.paise,name:item.name,quantity:body.quantity};
  }
  if(module==='appointments') {
    ensure(typeof body.slot==='string'&&/^\d{4}-\d\d-\d\dT\d\d:\d\d:00\.000Z$/.test(body.slot));
    data.slot=new Date(body.slot);
    ensure(+data.slot>Date.now()&&+data.slot<Date.now()+366*86400000&&data.slot.toISOString()===body.slot);
  }
  ensure(await Request.countDocuments(repo.filter).session(tx)<repo.cap.postings,409,'PLAN_LIMIT');
  const row=await repo.insert(Request,data);
  await repo.log('REQUEST',row._id);
  return {id:row._id};
}
async function consent(repo,body) {
  fields(body,['enabled']);
  ensure(typeof body.enabled==='boolean'&&(!body.enabled||repo.modules.includes('notifications')));
  await Link.updateOne({...repo.filter,_id:repo.link._id,userId:repo.user._id},
    {$set:{consent:body.enabled}},repo.session);
  await repo.log(body.enabled?'OPT_IN':'OPT_OUT',repo.link._id);
  return {enabled:body.enabled};
}
async function decide(repo,body,notify) {
  fields(body,notify?['requestId','status']:['requestId','status','next']);
  const row=await Request.findOne({...repo.filter,_id:id(body.requestId),module:{$in:repo.modules}}).session(repo.tx);
  ensure(row,404,'NOT_FOUND');
  ensure(row.status===body.status,409,'STALE_RECORD');
  if(notify) {
    const link=await Link.findOne({...repo.filter,_id:row.linkId,contactId:row.contactId,state:'active',consent:true}).session(repo.tx);
    ensure(repo.modules.includes('notifications')&&link&&link.grants.includes(row.module)&&link.grants.includes('notifications')&&await current(repo,link),403,'NOT_PERMITTED');
    await repo.insert(Notice,{linkId:row.linkId,requestId:row._id,module:row.module,status:row.status,approvedBy:repo.user._id});
    await repo.log('NOTIFY',row._id);
  } else {
    ensure(transitions(row).includes(body.next),409,'INVALID_STAGE');
    if(row.slot&&body.next==='accepted') {
      ensure(row.slot>Date.now(),409,'SLOT_EXPIRED');
      ensure(!await Request.exists({...repo.filter,module:'appointments',status:'accepted',slot:row.slot}).session(repo.tx),409,'SLOT_TAKEN');
    }
    row.status=body.next;
    row.changes.push({actor:repo.user._id,at:new Date(),status:body.next});
    await row.save(repo.session);
    await repo.log(row.status.toUpperCase(),row._id);
  }
  return {status:row.status};
}
module.exports={queue,view,submit,consent,decide};
