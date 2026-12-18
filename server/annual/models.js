'use strict';
const mongoose=require('mongoose');
const oid=mongoose.Schema.Types.ObjectId;
function model(name,fields,indexes) {
  const schema=new mongoose.Schema({businessId:{type:oid,required:true,immutable:true},...fields},
    {timestamps:true,strict:'throw',autoCreate:false,autoIndex:false});
  for(const [keys,options] of indexes) schema.index(keys,options);
  return mongoose.model(name,schema);
}
const unique={unique:true};
const Deal=model('AnnualDeal',{
  requester:oid,requirements:String,plan:String,stage:String,version:Number,quoteId:oid,
  acceptedBy:oid,acceptedAt:Date,checkoutUntil:Date,linkId:String,url:String,
  paymentId:String,paidAt:Date,readyBy:oid,launchedBy:oid,start:Date,end:Date,
  renewal:Boolean,refundPaise:Number,revision:Number
},[[{businessId:1},unique],[{linkId:1},{unique:true,sparse:true}],[{paymentId:1},{unique:true,sparse:true}]]);
const Quote=model('AnnualQuote',{
  version:Number,scope:String,terms:String,plan:String,limit:Number,paise:Number,validUntil:Date,issuer:oid,
  policy:String
},[[{businessId:1,version:1},unique]]);
const Document=model('AnnualDocument',{
  kind:String,reference:String,quoteId:oid,paymentId:String,paise:Number,currency:String,issuedAt:Date,
  scope:String,plan:String,mode:String
},[[{businessId:1,reference:1},unique]]);
const Delivery=model('AnnualDelivery',{hash:String},[[{businessId:1,hash:1},unique]]);
const Project=model('AnnualProject',{name:String,author:oid},[[{businessId:1,_id:1},unique]]);
async function prepare(){
  for(const m of [Deal,Quote,Document,Delivery,Project]) {
    await m.createCollection();
    await m.createIndexes();
  }
}
module.exports={Deal,Quote,Document,Delivery,Project,prepare};
