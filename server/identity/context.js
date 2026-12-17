'use strict';
const {Business, Member} = require('./models');
const {ensure, id, same} = require('./validation');
const permissions = new Map([
  ['owner',['read','write','export','team','audit']],
  ['editor',['read','write']],
  ['viewer',['read']]
]);

// Selection is a session preference. Every action independently rechecks membership.
async function tenant(ctx, businessId, action, switching = false) {
  const {user,session,tx}=ctx;
  const bid=id(businessId);
  if (!switching) ensure(same(session.businessId,bid),403,'WORKSPACE_MISMATCH');
  const member = await Member.findOne({businessId:bid,userId:user._id,active:true}).session(tx);
  ensure(member && permissions.get(member.role)?.includes(action),403,'ACCESS_DENIED');
  // All writes to a tenant share a write conflict with role changes and revocation.
  const business = action==='read' || action==='audit'
    ? await Business.findById(bid).session(tx)
    : await Business.findOneAndUpdate({_id:bid},{$inc:{revision:1}},{session:tx});
  ensure(business,404,'NOT_FOUND');
  return {...ctx,member,business,scope:Object.freeze({businessId:business._id,ownerId:{$exists:false}})};
}
function personal(ctx) {
  ensure(!ctx.session.businessId,403,'WORKSPACE_MISMATCH');
  return {...ctx,scope:Object.freeze({ownerId:ctx.user._id,businessId:{$exists:false}})};
}
module.exports={tenant,personal};
