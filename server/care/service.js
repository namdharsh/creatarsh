'use strict';
const {User,Care,audit}=require('../identity/models');
const {ensure,fields,id,text,digest}=require('../identity/validation');

const windowMs=90*86400000;
function platform({user,session}) {
  ensure(user.platformRole==='admin',403,'PLATFORM_REQUIRED');
  ensure(session.elevatedUntil>Date.now(),403,'STEP_UP_REQUIRED');
}
// Platform staff can see voluntarily submitted cases only. A business queue
// always needs one explicit business ID, even for platform staff.
function queue(ctx,admin=false,target=null) {
  const {user,tx,business}=ctx;
  if(admin) platform(ctx);
  else ensure(ctx.scope,403,'ACCESS_DENIED');
  const businessId=admin?target&&id(target):business?._id;
  const scope=admin?{businessId:businessId||{$exists:false}}:ctx.scope;
  const log=(action,targetId)=>audit(tx,action,user._id,{businessId,targetId,area:admin?'platform':undefined});
  const projection='_id kind subject message reply status createdAt updatedAt revision resolvedAt hold redactedAt';
  async function list(query,exporting=false) {
    fields(query,['before','active']);
    const filter={...scope};
    if(query.active!==undefined) {
      ensure(query.active==='1'&&!exporting);
      filter.status={$in:['open','in_progress']};
    }
    if(query.before!==undefined) filter._id={$lt:id(query.before)};
    const rows=await Care.find(filter).select(projection).sort({_id:-1}).limit(26).session(tx).lean();
    if(admin||exporting) await log(admin?'CARE_QUEUE_READ':'CARE_EXPORTED');
    return {cases:rows.slice(0,25),nextBefore:rows.length>25?rows[24]._id:null};
  }
  async function create(body) {
    fields(body,['kind','subject','message']);
    ensure(!admin&&['support','export','retention'].includes(body.kind));
    const subject=text(body.subject,100);
    ensure(typeof body.message==='string'&&body.message.length<=1600);
    const message=text(body.message.replace(/\r?\n/g,' '),1600);
    // tenant() already takes the tenant write lock. Serialize personal quota checks too.
    if(!businessId) await User.updateOne({_id:user._id},{$inc:{revision:1}},{session:tx});
    ensure(await Care.countDocuments({...scope,status:{$ne:'resolved'}}).session(tx)<10,429,'CASE_LIMIT');
    ensure(await Care.countDocuments({...scope,createdAt:{$gte:new Date(Date.now()-86400000)}}).session(tx)<20,429,'CASE_LIMIT');
    const item=await new Care({...(businessId?{businessId}:{ownerId:user._id}),kind:body.kind,subject,message}).save({session:tx});
    await log('CARE_OPENED',item._id);
    return {id:item._id};
  }
  async function change(key,body,production) {
    ensure(admin,403,'PLATFORM_REQUIRED');
    const {op,revision}=body;
    const expected=['op','revision'];
    fields(body,[...expected,...(op==='reply'?['status','reply']:op==='apply'?['confirmation']:[])]);
    ensure(Number.isSafeInteger(revision)&&revision>=0);
    const filter={...scope,_id:id(key)};
    const row=await Care.findOne(filter).session(tx).lean();
    ensure(row,404,'NOT_FOUND');
    ensure(!row.redactedAt&&row.revision===revision,409,'CASE_CHANGED');
    const update={};
    if(op==='reply') {
      ensure(row.status!=='resolved'&&['in_progress','resolved'].includes(body.status),409,'CASE_CHANGED');
      ensure(typeof body.reply==='string'&&body.reply.length<=1600);
      update.reply=text(body.reply.replace(/\r?\n/g,' '),1600);
      update.status=body.status;
      if(body.status==='resolved') update.resolvedAt=new Date();
    } else if(op==='hold'||op==='release') {
      ensure(row.hold!==(op==='hold'),409,'CASE_CHANGED');
      update.hold=op==='hold';
    } else {
      ensure(op==='preview'||op==='apply');
      const eligible=!!(row.status==='resolved'&&row.resolvedAt&&Date.now()-row.resolvedAt.getTime()>=windowMs&&!row.hold);
      const confirmation=digest(['care',key,revision,String(user._id),String(ctx.session._id)].join('|'));
      if(op==='preview') {
        await log('CARE_PREVIEW',row._id);
        return {eligible,canApply:eligible&&!production,fields:['subject','message','reply'],
          confirmation:eligible&&!production?confirmation:undefined};
      }
      ensure(!production,403,'RETENTION_DISABLED');
      ensure(eligible&&body.confirmation===confirmation,409,'RETENTION_BLOCKED');
      Object.assign(update,{subject:'Content removed',message:'',reply:'',redactedAt:new Date()});
    }
    const saved=await Care.updateOne({...filter,revision},{$set:update,$inc:{revision:1}},{session:tx});
    ensure(saved.modifiedCount===1,409,'CASE_CHANGED');
    await log('CARE_'+op.toUpperCase(),row._id);
    return {revision:revision+1};
  }
  return {list,create,change};
}
module.exports={queue,platform};
