'use strict';
const mongoose=require('mongoose');
const {atomic,audit}=require('../identity/models');
const {ensure}=require('../identity/validation');
const {validate}=require('./schema');
const options={timestamps:true,strict:'throw',autoIndex:false,autoCreate:false};
const oid=mongoose.Schema.Types.ObjectId;
const Head=mongoose.model('StorefrontHead',new mongoose.Schema({
  _id:String,live:Number,sequence:Number
},options));
const schema=new mongoose.Schema({
  number:{type:Number,required:true,immutable:true},base:{type:Number,immutable:true},
  site:{type:mongoose.Schema.Types.Mixed,immutable:true,required:true},
  author:oid,reviewer:oid,reviewGrant:Number,operator:oid,operatorGrant:Number,
  scheduledFor:Date,publishedAt:Date,restoredFrom:Number,
  status:{type:String,required:true,enum:['draft','submitted','approved','scheduled','published','withdrawn','stale']}
},options);
schema.index({number:1},{unique:true});
schema.index({status:1,scheduledFor:1});
const Revision=mongoose.model('StorefrontRevision',schema);
const key='creatarsh.in';
async function prepare(config) {
  for(const model of [Head,Revision]) {
    await model.createCollection();
    await model.createIndexes();
  }
  await atomic(async tx=>{
    if (await Head.exists({_id:key}).session(tx)) return;
    const site=validate(require('./starter'),config);
    const revision=await new Revision({number:1,base:0,site,status:'published',publishedAt:new Date()}).save({session:tx});
    await new Head({_id:key,live:1,sequence:1}).save({session:tx});
    await audit(tx,'CMS_INITIALIZED',undefined,{targetId:revision._id,area:'platform'});
  });
  validate((await current()).site,config);
}
async function head(tx) {
  return ensure(await Head.findById(key).session(tx).lean(),503,'CONTENT_UNAVAILABLE');
}
async function current() {
  const {live}=await head(null);
  const doc=await Revision.findOne({number:live,status:'published'}).select('site number').lean();
  return ensure(doc,503,'CONTENT_UNAVAILABLE');
}
async function get(number,tx) {
  return ensure(await Revision.findOne({number}).session(tx),404,'REVISION_NOT_FOUND');
}
function history(before,tx) {
  return Revision.find(before?{number:{$lt:before}}:{}).select('-site -__v').sort({number:-1}).limit(30).session(tx).lean();
}
async function append(tx,base,values) {
  const state=await Head.findOneAndUpdate({_id:key,live:base},{$inc:{sequence:1}},{session:tx,returnDocument:'after'});
  ensure(state,409,'STALE_BASE');
  if(values.status==='draft') ensure(state.sequence<=5000,429,'REVISION_LIMIT');
  return new Revision({...values,base,number:state.sequence}).save({session:tx});
}
async function activate(doc,tx) {
  const update=await Head.updateOne({_id:key,live:doc.base},{$set:{live:doc.number}},{session:tx});
  ensure(update.matchedCount,409,'STALE_BASE');
  doc.status='published';
  doc.publishedAt=new Date();
  await doc.save({session:tx});
}
function due() {
  return Revision.find({status:'scheduled',scheduledFor:{$lte:new Date()}}).sort({scheduledFor:1,number:1}).limit(20).select('number').lean();
}
module.exports={prepare,head,current,get,history,append,activate,due};
