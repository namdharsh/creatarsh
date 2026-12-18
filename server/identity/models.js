'use strict';
const mongoose = require('mongoose');
const { roles } = require('./validation');
const oid = mongoose.Schema.Types.ObjectId;
const requiredId = {type:oid, required:true};
const requiredText = {type:String, required:true};
function model(name, fields, indexes = []) {
  const schema = new mongoose.Schema(fields, {timestamps:true, strict:'throw', autoIndex:false, autoCreate:false});
  for (const [keys, options] of indexes) schema.index(keys, options);
  return mongoose.model(name, schema);
}
const unique = {unique:true};
const ttl = {expireAfterSeconds:0};
const User = model('Identity', {
  email:requiredText, name:requiredText, passwordHash:{type:String,select:false}, verifiedAt:Date,
  roleVersion:{type:Number,default:0}, active:{type:Boolean,default:true}, platformRole:{type:String,enum:['none','admin','editor','publisher'],default:'none'},
  customerId:oid, managerId:oid, migrationId:String, revision:{type:Number,default:0}
}, [[{email:1},unique],[{customerId:1},{unique:true,sparse:true}],[{managerId:1},{unique:true,sparse:true}]]);
const Session = model('IdentitySession', {
  digest:requiredText, userId:requiredId, businessId:oid, expiresAt:{type:Date,required:true},
  idleUntil:{type:Date,required:true}, elevatedUntil:Date, challenge:String, challengeUntil:Date
}, [[{digest:1},unique],[{userId:1}],[{expiresAt:1},ttl]]);
const Proof = model('IdentityProof', {
  email:requiredText, purpose:{type:String,required:true,enum:['verify','recover']},
  digest:requiredText, expiresAt:{type:Date,required:true}, userId:oid
}, [[{digest:1},unique],[{email:1,purpose:1},unique],[{expiresAt:1},ttl]]);
const Business = model('Business', {name:requiredText, revision:{type:Number,default:0}});
const Member = model('Membership', {
  businessId:requiredId, userId:requiredId, role:{type:String,enum:roles,required:true},
  active:{type:Boolean,default:true}
}, [[{businessId:1,userId:1},unique],[{userId:1,active:1}]]);
const Invite = model('WorkspaceInvite', {
  businessId:requiredId, email:requiredText, issuer:requiredId, digest:requiredText,
  role:{type:String,enum:['editor','viewer'],required:true}, expiresAt:{type:Date,required:true}
}, [[{businessId:1,email:1},unique],[{digest:1},unique],[{expiresAt:1},ttl]]);
const Note = model('WorkspaceNote', {
  ownerId:oid, businessId:oid, authorId:requiredId, text:requiredText,
  comments:[{authorId:requiredId,text:requiredText}]
}, [[{businessId:1,createdAt:-1}],[{ownerId:1,createdAt:-1}]]);
Note.schema.path('text').validate(function () {
  return !(this instanceof mongoose.Document) || Boolean(this.ownerId) !== Boolean(this.businessId);
}, 'Exactly one workspace is required');
const Audit = model('IdentityAudit', {
  actorId:oid, businessId:oid, targetId:oid, action:requiredText, area:requiredText, migrationId:String, changeId:oid
}, [[{changeId:1},{unique:true,sparse:true}],[{businessId:1,createdAt:-1}],[{actorId:1,createdAt:-1}],[{area:1,createdAt:-1}]]);
const Care=model('SupportCase',{
  businessId:oid,ownerId:oid,kind:{type:String,enum:['support','export','retention'],required:true},
  subject:requiredText,message:String,reply:String,revision:{type:Number,default:0},
  status:{type:String,enum:['open','in_progress','resolved'],default:'open'},
  resolvedAt:Date,redactedAt:Date,hold:{type:Boolean,default:false}
},[[{businessId:1,_id:-1}],[{ownerId:1,_id:-1}],[{businessId:1,status:1,_id:-1}],[{ownerId:1,status:1,_id:-1}]]);
Care.schema.pre('validate',function() {
  if(Boolean(this.ownerId)===Boolean(this.businessId)) throw Error('Invalid support scope');
});
const models = {Care,User,Session,Proof,Business,Member,Invite,Note,Audit};
async function prepare() {
  const hello = await mongoose.connection.db.admin().command({hello:1});
  if (!hello.setName && hello.msg !== 'isdbgrid') throw Error('Transactions required');
  for (const model of Object.values(models)) {
    await model.createCollection();
    await model.createIndexes();
  }
}
const atomic = fn => mongoose.connection.transaction(fn, {
  readPreference:'primary',readConcern:{level:'snapshot'},writeConcern:{w:'majority'}
});
async function audit(tx, action, actorId, { businessId, targetId, migrationId, changeId, area } = {}) {
  await new Audit({action,actorId,businessId,targetId,migrationId,changeId,
    area:area || (businessId ? 'business':'identity')}).save({session:tx});
}
module.exports = {...models, prepare, atomic, audit};
