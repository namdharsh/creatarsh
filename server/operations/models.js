'use strict';
const mongoose=require('mongoose');
const oid=mongoose.Schema.Types.ObjectId;
function model(name,fields,indexes) {
  const schema=new mongoose.Schema({businessId:{type:oid,required:true,immutable:true},...fields},
    {timestamps:true,strict:'throw',autoCreate:false,autoIndex:false,versionKey:false});
  for(const [keys,options] of indexes) schema.index({businessId:1,...keys},options);
  return mongoose.model('Operations'+name,schema);
}
const unique={unique:true};
const Settings=model('Settings',{modules:[String],version:Number},[[{},unique]]);
const Record=model('Record',{
  kind:{type:String,enum:['customer','supplier','product','service'],required:true,immutable:true},
  code:{type:String,required:true,immutable:true},name:{type:String,required:true},
  email:String,emailEpoch:Number,phone:String,note:String,paise:Number,revision:Number,actorId:oid
},[[{code:1},unique],[{kind:1}]]);
const line=new mongoose.Schema({itemId:oid,kind:String,code:String,name:String,quantity:Number,unitPaise:Number},
  {_id:false,strict:'throw'});
// Invoice lines carry both their price snapshot and the stock movement.
const Entry=model('Entry',{
  sequence:{type:Number,required:true},actorId:{type:oid,required:true},
  kind:{type:String,required:true,enum:['stock','invoice','payment','expense','reversal']},
  reason:String,partyId:oid,partyName:String,itemId:oid,quantity:Number,invoiceId:oid,
  paise:Number,lines:{type:[line],default:undefined},method:String,reverses:oid
},[[{sequence:1},unique],[{reverses:1},{unique:true,partialFilterExpression:{reverses:{$exists:true}}}]]);
const Command=model('Command',{
  key:String,digest:String,actorId:oid,operation:String,ids:[oid]
},[[{key:1},unique]]);
async function prepare(){
  for(const m of [Settings,Record,Entry,Command]) {
    await m.createCollection();
    await m.createIndexes();
  }
}
module.exports={Settings,Record,Entry,Command,prepare};
