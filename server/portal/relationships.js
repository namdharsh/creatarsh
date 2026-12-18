'use strict';
const {Link}=require('./models');
const {scoped,current,fence}=require('./repository');
const {personal}=require('../identity/context');
const {Member,atomic,audit}=require('../identity/models');
const {fields,id,ensure,token,digest,random,same,Fault}=require('../identity/validation');

async function invite(repo,body) {
  fields(body,['contactId','revision','grants']);
  const contact=await repo.contact(id(body.contactId));
  ensure(repo.config&&contact?.email&&contact.revision===body.revision,409,'CONTACT_CHANGED');
  const {grants}=body;
  ensure(Array.isArray(grants)&&grants.length<=repo.modules.length&&new Set(grants).size===grants.length&&
    grants.every(key=>repo.modules.includes(key))&&grants.some(key=>key!=='notifications'),400,'INVALID_GRANTS');
  const key={...repo.filter,contactId:contact._id};
  const previous=await Link.findOne(key).session(repo.tx);
  ensure(previous?.state!=='active',409,'LINK_EXISTS');
  ensure(!previous?.userId||previous.email===contact.email,409,'IDENTITY_BOUND');
  const raw=random();
  const link=await Link.findOneAndUpdate(key,{$set:{issuer:repo.user._id,epoch:contact.emailEpoch||0,
    grants,email:contact.email,digest:digest(raw),state:'pending',consent:false,expires:new Date(Date.now()+48*3600000)}},
    {...repo.session,upsert:true,returnDocument:'after'});
  await repo.log('INVITE',link._id);
  return {businessId:repo.businessId,linkId:link._id,address:contact.email,raw};
}
function deliver(mail) {
  return async ({businessId,linkId,address,raw})=>{
    try {await mail(address,'claim',raw);}
    catch {
      await atomic(async tx=>{
        await Link.updateOne({businessId,_id:linkId,digest:digest(raw),state:'pending'},
          {$set:{state:'failed'},$unset:{digest:1,expires:1}},{session:tx});
        await audit(tx,'PORTAL_DELIVERY_FAILED',undefined,{businessId,targetId:linkId});
      });
      throw new Fault(503,'MAIL_UNAVAILABLE');
    }
    return {sent:true};
  };
}
async function revoke(repo,body) {
  fields(body,['linkId']);
  const link=await Link.findOneAndUpdate({...repo.filter,_id:id(body.linkId),state:{$in:['pending','active']}},
    {$set:{state:'revoked',consent:false},$unset:{digest:1,expires:1}},repo.session);
  ensure(link,404,'NOT_FOUND');
  await repo.log('REVOKE',link._id);
  return {revoked:true};
}
async function claim(ctx,body,accept) {
  fields(body,accept?['token','consent']:['token']);
  const {user,tx}=ctx;
  const lookup={digest:token(body.token),email:user.email,state:'pending',expires:{$gt:new Date()}};
  const route=await Link.findOne(lookup).select('businessId').session(tx).lean();
  const valid=value=>ensure(value,400,'INVALID_LINK');
  valid(route);
  const businessId=route.businessId;
  if(accept) await fence(tx,businessId);
  const link=await Link.findOne({...lookup,businessId}).session(tx);
  valid(link&&(!link.userId||same(link.userId,user._id)));
  const repo=await scoped(ctx,businessId,accept);
  valid(repo.config&&await current(repo,link));
  valid(await Member.exists({businessId,userId:link.issuer,active:true,role:'owner'}).session(tx));
  const modules=repo.modules.filter(m=>link.grants.includes(m));
  valid(modules.some(key=>key!=='notifications'));
  if(!accept) return {title:repo.config.title,slug:repo.config.slug,modules,notifications:modules.includes('notifications')};
  ensure(typeof body.consent==='boolean'&&(!body.consent||modules.includes('notifications')));
  Object.assign(link,{userId:user._id,state:'active',consent:body.consent,digest:undefined,expires:undefined,claimedAt:new Date()});
  await link.save(repo.session);
  await repo.log('CLAIM',link._id);
  return {businessId,linkId:link._id};
}
async function mine(ctx) {
  personal(ctx);
  const rows=await Link.find({userId:ctx.user._id,state:'active',email:ctx.user.email}).session(ctx.tx).lean();
  const result=[];
  for(const link of rows) {
    try {
      const repo=await scoped(ctx,link.businessId,false);
      if(repo.config&&await current(repo,link)) result.push({businessId:link.businessId,linkId:link._id,
        title:repo.config.title,slug:repo.config.slug,theme:repo.config.theme,modules:repo.modules.filter(m=>link.grants.includes(m))});
    } catch(e) {
      if(!(e instanceof Fault&&['NO_ENTITLEMENT','MODULE_DISABLED'].includes(e.message))) throw e;
    }
  }
  return result;
}
module.exports={invite,deliver,revoke,claim,mine};
