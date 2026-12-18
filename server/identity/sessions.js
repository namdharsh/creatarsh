'use strict';
const crypto = require('node:crypto');
const {User, Session, Member, audit} = require('./models');
const {ensure, same, random, digest} = require('./validation');
const minute = 60000;
const idle = 30 * minute;
const lifetime = 12 * 60 * minute;

function cookies(config) {
  const secure = config.identityOrigin.startsWith('https://');
  const name = (secure ? '__Host-' : '') + 'creatarsh';
  const settings = {secure, httpOnly:true, sameSite:'lax', path:'/'};
  const csrf = key => crypto.createHmac('sha256',process.env.CUSTOMER_JWT_SECRET)
    .update('workspace:csrf:' + key).digest('base64url');
  function protect(req, res, next) {
    ensure(!req.get("Sec-Fetch-Site") || ["same-origin","none"].includes(req.get("Sec-Fetch-Site")),403,"BAD_ORIGIN");
    const values = (req.headers.cookie || '').split(';').map(s=>s.trim()).filter(s=>s.startsWith(name+'='));
    const raw = values.length === 1 ? values[0].slice(name.length+1) : '';
    req.sessionKey = /^[\w-]{43}$/.test(raw) ? raw : null;
    if (!['GET','HEAD'].includes(req.method)) {
      ensure(req.headers.origin === config.identityOrigin,403,'BAD_ORIGIN');
      const provided = req.get('X-CSRF-Token') || '';
      ensure(req.sessionKey && /^[\w-]{43}$/.test(provided) &&
        crypto.timingSafeEqual(Buffer.from(provided),Buffer.from(csrf(req.sessionKey))),403,'CSRF_REQUIRED');
      ensure(req.is('application/json'),415,'JSON_REQUIRED');
    }
    next();
  }
  function set(res, key) {
    res.cookie(name,key,{...settings,maxAge:lifetime});
    return csrf(key);
  }
  return {protect,set,csrf,clear:res=>res.clearCookie(name,settings)};
}

async function authenticate(req, tx, optional = false) {
  const now = new Date();
  const session = req.sessionKey && await Session.findOneAndUpdate({
    digest:digest(req.sessionKey), expiresAt:{$gt:now},idleUntil:{$gt:now}
  },{$set:{idleUntil:new Date(Date.now()+idle)}},{returnDocument:'after',session:tx});
  if (!session && optional) return null;
  ensure(session,401,'SIGN_IN_REQUIRED');
  const user = await User.findOne({_id:session.userId,active:true,verifiedAt:{$ne:null}}).session(tx);
  if (!user && optional) return null;
  ensure(user,401,'SIGN_IN_REQUIRED');
  return {session,user,tx};
}
async function start(tx, req, user) {
  if (req.sessionKey) await Session.deleteOne({digest:digest(req.sessionKey)},{session:tx});
  const overflow=await Session.find({userId:user._id}).sort({_id:-1}).skip(9).select('_id').session(tx);
  if(overflow.length) {
    await Session.deleteMany({userId:user._id,_id:{$in:overflow.map(s=>s._id)}},{session:tx});
    await audit(tx,'SESSION_LIMIT_REVOKED',user._id);
  }
  const key = random();
  await new Session({digest:digest(key),userId:user._id,expiresAt:new Date(Date.now()+lifetime),
    idleUntil:new Date(Date.now()+idle)}).save({session:tx});
  await audit(tx,'SESSION_STARTED',user._id);
  return key;
}
async function overview({session,user,tx}) {
  const memberships = await Member.find({userId:user._id,active:true}).session(tx)
    .populate({path:'businessId',model:'Business',select:'name',options:{session:tx}}).lean();
  const businesses = memberships.filter(m=>m.businessId).map(m=>({
    id:m.businessId._id,name:m.businessId.name,role:m.role
  }));
  const current = businesses.find(b=>same(b.id,session.businessId));
  if (!current && session.businessId) {
    session.businessId = undefined;
    await session.save({session:tx});
  }
  return {user:{id:user._id,name:user.name,email:user.email,platformRole:user.platformRole},
    businesses, businessId:current?.id || null,sessionId:session._id,expiresAt:session.expiresAt};
}
module.exports = {cookies,authenticate,start,overview,minute};
