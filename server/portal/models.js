'use strict';
const mongoose=require('mongoose');
const oid=mongoose.Schema.Types.ObjectId;
const mixed=mongoose.Schema.Types.Mixed;
function model(name,columns,indexes) {
  const schema=new mongoose.Schema({businessId:{type:oid,required:true,immutable:true},...columns},
    {strict:'throw',timestamps:true,autoCreate:false,autoIndex:false,versionKey:false});
  for(const [keys,options] of indexes) schema.index(keys,options);
  return mongoose.model('Portal'+name,schema);
}
const unique={unique:true};
const Page=model('Page',{slug:String,live:Number,counter:Number},[
  [{businessId:1},unique],[{slug:1},{unique:true,sparse:true}]]);
const Revision=model('Revision',{version:Number,base:Number,config:mixed,author:oid,publishedAt:Date,publisher:oid,source:Number},
  [[{businessId:1,version:1},unique]]);
const Link=model('Link',{contactId:oid,userId:oid,email:String,epoch:Number,issuer:oid,digest:String,
  expires:Date,state:String,grants:[String],consent:Boolean,claimedAt:Date},[
  [{businessId:1,contactId:1},unique],[{userId:1,state:1}],[{digest:1},{unique:true,sparse:true}]]);
const Request=model('Request',{
  linkId:oid,contactId:oid,module:String,version:Number,workflow:String,status:String,
  answers:[{_id:false,key:String,label:String,value:mixed}],item:{id:oid,name:String,quantity:Number,unitPaise:Number},
  slot:Date,requestKey:String,hash:String,changes:[{_id:false,status:String,at:Date,actor:oid}]
},[[{businessId:1,linkId:1,requestKey:1},unique],[{businessId:1,createdAt:-1}],
  [{businessId:1,slot:1},{unique:true,partialFilterExpression:{module:'appointments',status:'accepted'}}]]);
const Notice=model('Notice',{linkId:oid,requestId:oid,status:String,module:String,approvedBy:oid},
  [[{businessId:1,linkId:1,requestId:1,status:1},unique]]);
async function prepare(){
  for(const m of [Page,Revision,Link,Request,Notice]) {await m.createCollection();await m.createIndexes();}
}
module.exports={Page,Revision,Link,Request,Notice,prepare};
