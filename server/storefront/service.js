'use strict';
const {User,atomic,audit}=require('../identity/models');
const {fields,ensure,same}=require('../identity/validation');
const {validate,sets,assets}=require('./schema');
const repo=require('./repository');
const editors=['editor','publisher','admin'];
const reviewers=['publisher','admin'];
const number=value=>{
  ensure((typeof value==='string'||typeof value==='number') && /^[1-9]\d{0,11}$/.test(String(value)));
  return Number(value);
};
function requireEditor({user}) {
  ensure(editors.includes(user.platformRole),403,'EDITOR_REQUIRED');
}
function stepUp(ctx) {
  ensure(ctx.session.elevatedUntil>Date.now(),403,'STEP_UP_REQUIRED');
}
function reviewer(ctx) {
  ensure(reviewers.includes(ctx.user.platformRole),403,'REVIEWER_REQUIRED');
}
function record(tx,doc,action,actor) {
  return audit(tx,'CMS_'+action,actor,{targetId:doc._id,area:'platform'});
}
const summary=doc=>({number:doc.number,status:doc.status});
async function overview(ctx,query) {
  fields(query,['before']);
  const {live}=await repo.head(ctx.tx);
  return {live,sets,assets,history:await repo.history(query.before===undefined?null:number(query.before),ctx.tx)};
}
async function read(ctx,value) {
  const doc=await repo.get(number(value),ctx.tx);
  await record(ctx.tx,doc,'READ',ctx.user._id);
  return doc;
}
async function draft(ctx,body,config) {
  fields(body,['base','site']);
  const doc=await repo.append(ctx.tx,number(body.base),{site:validate(body.site,config),author:ctx.user._id,status:'draft'});
  await record(ctx.tx,doc,'DRAFT',ctx.user._id);
  return summary(doc);
}
// An offline grant change invalidates any outstanding review or scheduled operation.
async function validGrant(id,grant,roles,tx) {
  const user=await User.findOne({_id:id,active:true,verifiedAt:{$ne:null},platformRole:{$in:roles}}).session(tx);
  return user && (user.roleVersion||0)===grant;
}
async function action(ctx,params,body,config) {
  const {tx,user}=ctx;
  const {operation}=params;
  fields(body,operation==='schedule'?['scheduledFor']:operation==='rollback'?['expectedLive']:[]);
  const doc=await repo.get(number(params.number),tx);
  const live=(await repo.head(tx)).live;
  const own=same(doc.author,user._id);
  const allowed=(...states)=>ensure(states.includes(doc.status),409,'INVALID_TRANSITION');
  if (operation==='rollback') {
    reviewer(ctx);
    stepUp(ctx);
    allowed('published');
    ensure(live!==doc.number && live===number(body.expectedLive),409,'STALE_BASE');
    const restored=await repo.append(tx,live,{site:validate(doc.site,config),author:user._id,
      restoredFrom:doc.number,status:'draft',operator:user._id});
    await repo.activate(restored,tx);
    await record(tx,restored,'ROLLBACK',user._id);
    return summary(restored);
  }
  if (operation==='withdraw') {
    allowed('draft','submitted','approved','scheduled');
    if (!own) reviewer(ctx);
    if (doc.status==='scheduled') stepUp(ctx);
    doc.status='withdrawn';
  } else {
    ensure(doc.base===live,409,'STALE_BASE');
    if (operation==='submit') {
      allowed('draft');
      ensure(own,403,'AUTHOR_REQUIRED');
      doc.status='submitted';
    } else if (operation==='approve') {
      reviewer(ctx);
      ensure(!own,403,'INDEPENDENT_REVIEW_REQUIRED');
      stepUp(ctx);
      allowed('submitted');
      doc.reviewer=user._id;
      doc.reviewGrant=user.roleVersion||0;
      doc.status='approved';
    } else {
      ensure(['schedule','publish'].includes(operation),404,'UNKNOWN_OPERATION');
      allowed('approved');
      if (!own) reviewer(ctx);
      stepUp(ctx);
      ensure(await validGrant(doc.reviewer,doc.reviewGrant,reviewers,tx),409,'APPROVAL_EXPIRED');
      validate(doc.site,config);
      doc.operator=user._id;
      doc.operatorGrant=user.roleVersion||0;
      if (operation==='schedule') {
        const time=Date.parse(body.scheduledFor);
        ensure(typeof body.scheduledFor==='string' && Number.isFinite(time) &&
          new Date(time).toISOString()===body.scheduledFor && time>Date.now(),400,'INVALID_TIME');
        doc.scheduledFor=new Date(time);
        doc.status='scheduled';
      } else await repo.activate(doc,tx);
    }
  }
  if (doc.isModified()) await doc.save({session:tx});
  await record(tx,doc,operation.toUpperCase(),user._id);
  return summary(doc);
}
async function publishDue(config) {
  for (const {number} of await repo.due()) {
    await atomic(async tx=>{
      const doc=await repo.get(number,tx);
      if (doc.status!=='scheduled' || doc.scheduledFor>Date.now()) return;
      const roles=same(doc.author,doc.operator)?editors:reviewers;
      if ((await repo.head(tx)).live!==doc.base ||
          !await validGrant(doc.reviewer,doc.reviewGrant,reviewers,tx) ||
          !await validGrant(doc.operator,doc.operatorGrant,roles,tx)) {
        doc.status='stale';
        await doc.save({session:tx});
      } else {
        validate(doc.site,config);
        await repo.activate(doc,tx);
      }
      await record(tx,doc,'SCHEDULE_'+doc.status.toUpperCase(),doc.operator);
    });
  }
}
module.exports={requireEditor,overview,read,draft,action,publishDue};
