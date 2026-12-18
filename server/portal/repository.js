'use strict';
const {Business,audit}=require('../identity/models');
const {ensure,id}=require('../identity/validation');
const {tenant,personal}=require('../identity/context');
const {Record,Settings,Entry}=require('../operations/models');
const {plan}=require('../operations/service');
const {Page,Revision,Link}=require('./models');
const {available}=require('./schema');

async function scoped(ctx,businessId,write) {
  const {tx,user}=ctx;
  const {access,cap}=await plan(tx,businessId,write?'write':'read');
  const filter={businessId},session={session:tx};
  const enabled=(await Settings.findOne(filter).session(tx).lean())?.modules||[];
  ensure(enabled.includes('contacts'),403,'MODULE_DISABLED');
  const page=await Page.findOne(filter).session(tx);
  const live=page?.live?await Revision.findOne({...filter,version:page.live,publishedAt:{$exists:true}}).session(tx).lean():null;
  const config=live?.config;
  const modules=config?available(config,enabled):[];
  return {tx,user,businessId,access,cap,enabled,page,config,modules,session,filter,
    log:(action,targetId)=>audit(tx,'PORTAL_'+action,user?._id,{businessId,targetId}),
    insert:(Model,data)=>new Model({...data,businessId}).save(session),
    contact:contactId=>Record.findOne({...filter,_id:contactId,kind:'customer'}).session(tx).lean()};
}
async function fence(tx,businessId) {
  ensure(await Business.findOneAndUpdate({_id:businessId},{$inc:{revision:1}},{session:tx}),404,'NOT_FOUND');
}
async function administrator(ctx,req,platform=false) {
  const bid=id(req.params.businessId),write=req.method==='POST';
  if(platform) {
    ensure(ctx.user.platformRole==='admin'&&ctx.session.elevatedUntil>Date.now(),403,'PLATFORM_STEP_UP');
    if(write) await fence(ctx.tx,bid);
    await audit(ctx.tx,'PORTAL_PLATFORM_ACCESS',ctx.user._id,{businessId:bid});
  } else await tenant(ctx,bid,'team');
  return scoped(ctx,bid,write);
}
async function current(repo,link) {
  const contact=await repo.contact(link.contactId);
  return contact&&contact.email===link.email&&(contact.emailEpoch||0)===link.epoch;
}
async function relationship(ctx,params,write=false) {
  personal(ctx);
  const businessId=id(params.businessId);
  if(write) await fence(ctx.tx,businessId);
  const link=await Link.findOne({businessId,_id:id(params.linkId),userId:ctx.user._id,
    email:ctx.user.email,state:'active'}).session(ctx.tx).lean();
  ensure(link,404,'NOT_FOUND');
  const repo=await scoped(ctx,businessId,write);
  ensure(repo.config&&await current(repo,link),404,'NOT_FOUND');
  const modules=repo.modules.filter(key=>link.grants.includes(key));
  return {...repo,modules,link,own:{businessId,linkId:link._id}};
}
// Fetch only this contact's invoices and their related payments and reversals.
async function invoices(repo) {
  const {filter,tx,link}=repo;
  const rows=await Entry.find({...filter,kind:'invoice',partyId:link.contactId})
    .select('sequence lines paise createdAt').sort({sequence:-1}).session(tx).lean();
  const payments=await Entry.find({...filter,kind:'payment',invoiceId:{$in:rows.map(i=>i._id)}})
    .select('invoiceId paise').session(tx).lean();
  const corrections=await Entry.find({...filter,kind:'reversal',reverses:{$in:[...rows,...payments].map(i=>i._id)}})
    .select('reverses').session(tx).lean();
  const reversed=new Set(corrections.map(i=>String(i.reverses)));
  const sums=new Map();
  for(const p of payments) if(!reversed.has(String(p._id))) {
    const key=String(p.invoiceId);
    sums.set(key,(sums.get(key)||0)+p.paise);
  }
  return rows.map(r=>{
    const voided=reversed.has(String(r._id)),received=sums.get(String(r._id))||0;
    return {number:r.sequence,issued:r.createdAt,paise:r.paise,voided,received,due:voided?0:r.paise-received,
      lines:r.lines.map(({name,unitPaise,quantity})=>({name,unitPaise,quantity}))};
  });
}
module.exports={administrator,scoped,fence,current,relationship,invoices};
