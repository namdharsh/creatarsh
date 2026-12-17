'use strict';
const {enrollable}=require('./legacy');
const bcrypt = require('bcryptjs');
const {User, Session, Proof, Audit, atomic, audit} = require('./models');
const {fields, email, text, password, token, ensure, random, digest, same} = require('./validation');
const {minute, start} = require('./sessions');

async function requestLink(input,purpose,send) {
  fields(input,['email']);
  const address = email(input.email);
  const raw = random();
  const hash = digest(raw);
  const issue = await atomic(async tx=>{
    const existing = await User.findOne({email:address}).session(tx);
    if ((existing && !existing.active) || (purpose==='verify' ? existing?.verifiedAt : !existing)) return false;
    if (!existing?.verifiedAt && !await enrollable(existing,address,tx)) return false;
    const expiresAt = new Date(Date.now() + (purpose==='verify' ? 30 : 15)*minute);
    await Proof.findOneAndUpdate({email:address,purpose},
      {$set:{digest:hash,expiresAt,userId:existing?._id || null}}, {upsert:true,session:tx});
    await audit(tx,purpose==='verify'?'VERIFICATION_REQUESTED':'RECOVERY_REQUESTED',existing?._id);
    return true;
  });
  try {
    await send(address, issue ? purpose : 'notice',issue ? raw : undefined);
  } catch (e) {
    if (issue) await Proof.deleteOne({digest:hash});
    throw e;
  }
}
async function complete(input,purpose) {
  fields(input,purpose==='verify'?['token','name','password']:['token','password']);
  const hash = token(input.token);
  const name = purpose==='verify' ? text(input.name) : undefined;
  const filter = {digest:hash,purpose,expiresAt:{$gt:new Date()}};
  ensure(await Proof.exists(filter),400,'INVALID_LINK');
  const passwordHash = await bcrypt.hash(password(input.password),12);
  await atomic(async tx=>{
    const proof = await Proof.findOneAndDelete({...filter,expiresAt:{$gt:new Date()}},{session:tx});
    ensure(proof,400,'INVALID_LINK');
    let user = await User.findOne({email:proof.email}).session(tx);
    if (proof.userId) {
      ensure(user && user.active && same(user._id,proof.userId),400,'INVALID_LINK');
      if (purpose==='verify') ensure(!user.verifiedAt,400,'INVALID_LINK');
    } else {
      ensure(!user && purpose==='verify',400,'INVALID_LINK');
      user = new User({email:proof.email,name});
    }
    if (!user.verifiedAt) ensure(await enrollable(user,proof.email,tx),400,'INVALID_LINK');
    user.passwordHash = passwordHash;
    user.verifiedAt ||= new Date();
    await user.save({session:tx});
    await Proof.deleteMany({email:proof.email},{session:tx});
    await Session.deleteMany({userId:user._id},{session:tx});
    await audit(tx,purpose==='verify'?'EMAIL_VERIFIED':'PASSWORD_RESET',user._id);
  });
}
let dummy;
async function login(req) {
  fields(req.body,['email','password']);
  const address = email(req.body.email);
  const pass = password(req.body.password);
  const user = await User.findOne({email:address}).select('+passwordHash');
  dummy ||= bcrypt.hash(random(),12);
  const matches = await bcrypt.compare(pass,user?.passwordHash || await dummy);
  if (!user?.active || !user.verifiedAt || !matches) {
    await audit(null,'LOGIN_FAILED',user?._id);
    ensure(false,401,'INVALID_CREDENTIALS');
  }
  return atomic(async tx=>{
    // Serialize session creation against a concurrent account reset.
    const current = await User.findOneAndUpdate({_id:user._id,active:true,passwordHash:user.passwordHash,
      verifiedAt:{$ne:null}},{$inc:{revision:1}},{session:tx});
    ensure(current,401,'INVALID_CREDENTIALS');
    return start(tx,req,current);
  });
}
async function end(ctx,sessionId) {
  const {tx,user,session} = ctx;
  const target = sessionId || session._id;
  const result = await Session.deleteOne({_id:target,userId:user._id},{session:tx});
  ensure(result.deletedCount,404,'NOT_FOUND');
  await audit(tx,'SESSION_ENDED',user._id,{targetId:target});
  return same(target,session._id);
}
function list({user,tx}) {
  const now = new Date();
  return Session.find({userId:user._id,expiresAt:{$gt:now},idleUntil:{$gt:now}})
    .select('_id createdAt updatedAt expiresAt').sort({createdAt:-1}).session(tx).lean();
}
function platform({user},cms=false) {
  ensure(user.platformRole==='admin'||(cms && ['editor','publisher'].includes(user.platformRole)),403,'PLATFORM_REQUIRED');
}
async function challenge({user,session,tx},cms) {
  platform({user},cms);
  const raw = random();
  session.challenge=digest(raw);
  session.challengeUntil=new Date(Date.now()+5*minute);
  await session.save({session:tx});
  await audit(tx,'PLATFORM_CHALLENGE',user._id,{area:'platform'});
  return {to:user.email,raw};
}
async function confirm({user,session,tx},input,cms) {
  platform({user},cms);
  fields(input,['token']);
  ensure(session.challenge===token(input.token) && session.challengeUntil>Date.now(),400,'INVALID_LINK');
  session.elevatedUntil=new Date(Date.now()+5*minute);
  session.challenge=undefined;
  session.challengeUntil=undefined;
  await session.save({session:tx});
  await audit(tx,'PLATFORM_VERIFIED',user._id,{area:'platform'});
}
async function platformEvents({user,session,tx}) {
  platform({user});
  ensure(session.elevatedUntil>Date.now(),403,'STEP_UP_REQUIRED');
  await audit(tx,'PLATFORM_AUDIT_READ',user._id,{area:'platform'});
  return Audit.find({area:'platform'}).select('actorId targetId action changeId migrationId createdAt').sort({createdAt:-1}).limit(100).session(tx).lean();
}
module.exports={requestLink,complete,login,list,end,challenge,confirm,platformEvents};
