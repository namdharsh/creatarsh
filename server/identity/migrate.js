'use strict';
// Standalone entry point. Never import server.js or start its connection-time seeds.
const fs = require('node:fs');
const mongoose = require('mongoose');
const {User,atomic,audit,prepare}=require('./models');
const {fields,id,email,text,ensure,same,Fault}=require('./validation');

function parse(plan) {
  fields(plan,['migrationId','rows']);
  const migrationId=id(plan.migrationId);
  ensure(Array.isArray(plan.rows) && plan.rows.length>0 && plan.rows.length<=100);
  const seen=new Set();
  const rows=plan.rows.map(row=>{
    fields(row,['identityId','email','name','customerId','managerId','managerUsername']);
    const data={_id:id(row.identityId),email:email(row.email),name:text(row.name),migrationId};
    ensure(row.customerId || row.managerId);
    if (row.customerId) data.customerId=id(row.customerId);
    if (row.managerId) {
      data.managerId=id(row.managerId);
      text(row.managerUsername);
    } else ensure(row.managerUsername===undefined);
    for (const key of ['_id','email','customerId','managerId']) {
      if (!data[key]) continue;
      const k=key+':'+data[key];
      ensure(!seen.has(k),409,'DUPLICATE_MAPPING');
      seen.add(k);
    }
    return {data,username:row.managerUsername};
  });
  return rows;
}
async function migrate(plan,apply=false) {
  const rows=parse(plan);
  async function check(tx) {
    const pending=[];
    for (const {data,username} of rows) {
      for (const [key,collection] of [['customerId','customers'],['managerId','managers']]) {
        if (!data[key]) continue;
        const source=await mongoose.connection.db.collection(collection).findOne({
          _id:new mongoose.Types.ObjectId(data[key]),active:true,
          ...(key==='customerId'?{email:data.email}:{username})
        },{projection:{_id:1},session:tx});
        ensure(source,409,'SOURCE_MISMATCH');
      }
      const keys=Object.keys(data).filter(k=>!['migrationId','name'].includes(k));
      const matches=await User.find({$or:keys.map(k=>({[k]:data[k]}))}).session(tx).lean();
      if (!matches.length) pending.push(data);
      else ensure(matches.length===1 && ['_id','email','customerId','managerId','migrationId','name']
        .every(k=>same(matches[0][k],data[k])),409,'MAPPING_CONFLICT');
    }
    if (apply && tx) {
      for (const data of pending) {
        const user=await new User(data).save({session:tx});
        await audit(tx,'IDENTITY_MAPPED',undefined,{targetId:user._id,migrationId:data.migrationId,area:'platform'});
      }
    }
    return {mode:apply?'apply':'dry-run',rows:rows.length,unchanged:rows.length-pending.length,
      toCreate:pending.length,created:tx?pending.length:0};
  }
  if (!apply) return check(null);
  await check(null);
  await prepare();
  return atomic(check);
}
async function main() {
  const [file,option,...extra]=process.argv.slice(2);
  ensure(file && !extra.length && [undefined,'--dry-run','--apply'].includes(option));
  ensure(process.env.MONGODB_URI,400,'DATABASE_REQUIRED');
  const plan=JSON.parse(fs.readFileSync(file,'utf8'));
  parse(plan);
  await mongoose.connect(process.env.MONGODB_URI,{autoIndex:false,autoCreate:false,serverSelectionTimeoutMS:7000});
  console.log(JSON.stringify(await migrate(plan,option==='--apply')));
}
if (require.main===module) main().catch(e=>{
  console.error(e instanceof Fault?e.message:'MIGRATION_FAILED');
  process.exitCode=1;
}).finally(()=>mongoose.disconnect());
module.exports={migrate};
