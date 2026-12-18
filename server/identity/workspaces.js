'use strict';
const {Business, Member, Invite, User, Audit, Session, audit} = require('./models');
const {roles, fields, ensure, text, email, id, random, digest, token} = require('./validation');
const {tenant} = require('./context');

async function membershipCapacity(user,tx) {
  await User.updateOne({_id:user._id},{$inc:{revision:1}},{session:tx});
  ensure(await Member.countDocuments({userId:user._id,active:true}).session(tx)<50,429,'WORKSPACE_LIMIT');
}
async function create({user,tx},body) {
  fields(body,['name']);
  await membershipCapacity(user,tx);
  const business = await new Business({name:text(body.name)}).save({session:tx});
  await new Member({businessId:business._id,userId:user._id,role:'owner'}).save({session:tx});
  await audit(tx,'BUSINESS_CREATED',user._id,{businessId:business._id});
  return {id:business._id,name:business.name,role:'owner'};
}
async function select(ctx,body) {
  fields(body,['businessId']);
  if (body.businessId!==null) await tenant(ctx,body.businessId,'read',true);
  ctx.session.businessId=body.businessId;
  ctx.session.elevatedUntil=undefined;
  ctx.session.challenge=undefined;
  ctx.session.challengeUntil=undefined;
  await ctx.session.save({session:ctx.tx});
  await audit(ctx.tx,'WORKSPACE_SELECTED',ctx.user._id,{businessId:body.businessId});
  return {businessId:body.businessId};
}
async function invite({business,user,tx},body) {
  fields(body,['email','role']);
  const address=email(body.email);
  ensure(['editor','viewer'].includes(body.role) && address!==user.email);
  const businessId=business._id;
  const account=await User.findOne({email:address}).session(tx);
  if (account) {
    ensure(!await Member.exists({businessId,userId:account._id,active:true}).session(tx),409,'ALREADY_MEMBER');
  }
  ensure(await Invite.countDocuments({businessId,email:{$ne:address},expiresAt:{$gt:new Date()}}).session(tx)<100,429,'INVITATION_LIMIT');
  const raw=random();
  const draft=await Invite.findOneAndUpdate({businessId,email:address},
    {$set:{issuer:user._id,role:body.role,digest:digest(raw),expiresAt:new Date(Date.now()+48*3600000)}},
    {upsert:true,returnDocument:'after',session:tx});
  await audit(tx,'INVITATION_CREATED',user._id,{businessId,targetId:draft._id});
  return {raw,address,businessId,inviteId:draft._id};
}
async function cancel({business,user,tx},inviteId) {
  const businessId=business._id;
  const removed=await Invite.findOneAndDelete({businessId,_id:id(inviteId)},{session:tx});
  ensure(removed,404,'NOT_FOUND');
  await audit(tx,'INVITATION_CANCELLED',user._id,{businessId,targetId:removed._id});
}
async function resolveInvitation({user,tx},body,consume) {
  fields(body,['token']);
  const filter={email:user.email,digest:token(body.token),expiresAt:{$gt:new Date()}};
  const invite=consume ? await Invite.findOneAndDelete(filter,{session:tx}) : await Invite.findOne(filter).session(tx);
  ensure(invite,400,'INVALID_LINK');
  const {businessId,issuer,role}=invite;
  const business=consume ? await Business.findOneAndUpdate({_id:businessId},{$inc:{revision:1}},{session:tx})
    : await Business.findById(businessId).session(tx);
  ensure(business && await Member.exists({businessId,userId:issuer,role:'owner',active:true}).session(tx),400,'INVALID_LINK');
  ensure(await User.exists({_id:issuer,active:true}).session(tx),400,'INVALID_LINK');
  return {id:businessId,name:business.name,role};
}
async function preview(ctx,body) {
  return resolveInvitation(ctx,body,false);
}
async function accept({user,tx},body) {
  const target=await resolveInvitation({user,tx},body,true);
  const {id:businessId,role}=target;
  const record=await Member.findOne({businessId,userId:user._id}).session(tx);
  ensure(!record?.active,409,'ALREADY_MEMBER');
  await membershipCapacity(user,tx);
  // Never reuse a revoked grant ID. Old membership URLs must not apply to a new grant.
  if (record) await Member.deleteOne({_id:record._id,businessId,userId:user._id,active:false},{session:tx});
  const member=await new Member({userId:user._id,businessId,role}).save({session:tx});
  await audit(tx,'INVITATION_ACCEPTED',user._id,{businessId,targetId:member._id});
  return target;
}
async function team({business,tx}) {
  const businessId=business._id;
  const members=await Member.find({businessId,active:true}).session(tx)
    .populate({path:'userId',model:'Identity',select:'name email',options:{session:tx}}).lean();
  const invitations=await Invite.find({businessId,expiresAt:{$gt:new Date()}})
    .select('_id email role expiresAt').session(tx).lean();
  return {members:members.map(m=>({id:m._id,role:m.role,email:m.userId?.email,name:m.userId?.name})),invitations};
}
async function change({business,user,tx},memberId,body) {
  const businessId=business._id;
  if (body!==null) {
    fields(body,['role']);
    ensure(roles.includes(body.role));
  }
  const member=await Member.findOne({_id:id(memberId),businessId,active:true}).session(tx);
  ensure(member,404,'NOT_FOUND');
  const demoting=member.role==='owner' && body?.role!=='owner';
  if (demoting) {
    // The business revision is locked before counting, including concurrent self-removal.
    const others=await Member.find({businessId,active:true,role:'owner',_id:{$ne:member._id}}).session(tx);
    ensure(await User.exists({_id:{$in:others.map(m=>m.userId)},active:true,verifiedAt:{$ne:null}}).session(tx),409,'LAST_OWNER');
    await Invite.deleteMany({businessId,issuer:member.userId},{session:tx});
  }
  if (body===null) {
    await Member.updateOne({_id:member._id,businessId},{$set:{active:false}},{session:tx});
    await Session.updateMany({businessId,userId:member.userId},{$unset:{businessId:1}},{session:tx});
  } else {
    await Member.updateOne({_id:member._id,businessId},{$set:{role:body.role}},{session:tx});
  }
  await audit(tx,body===null?'MEMBERSHIP_REVOKED':'ROLE_'+body.role.toUpperCase(),user._id,{businessId,targetId:member._id});
}
function events({business,tx}) {
  return Audit.find({businessId:business._id,area:'business'}).select('action actorId targetId createdAt')
    .sort({createdAt:-1}).limit(100).session(tx).lean();
}
module.exports={create,select,invite,cancel,preview,accept,team,change,events};
