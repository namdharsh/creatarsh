'use strict';
// Offline operations only. The database operator must verify the owner-approved change.
const fs=require('node:fs');
const mongoose=require('mongoose');
const {User,Session,Audit,audit,atomic}=require('./models');
const {ensure,id,fields,email,Fault}=require('./validation');

async function changePlatformRole(request,apply=false) {
  fields(request,['identityId','email','from','to','changeId']);
  const {from,to}=request;
  const changeId=id(request.changeId);
  const roles=['admin','editor','publisher','none'];
  ensure(roles.includes(from) && roles.includes(to) && to!==from && (from==='none'||to==='none'));
  const query={_id:id(request.identityId),email:email(request.email),platformRole:from};
  if (to!=='none') Object.assign(query,{active:true,verifiedAt:{$ne:null}});
  ensure(await User.exists(query),409,'IDENTITY_MISMATCH');
  ensure(!await Audit.exists({changeId}),409,'CHANGE_ALREADY_APPLIED');
  if (!apply) return {mode:'dry-run',matched:1,changed:0};
  return atomic(async tx=>{
    const user=await User.findOneAndUpdate(query,{$set:{platformRole:to},$inc:{roleVersion:1}},{session:tx});
    ensure(user,409,'IDENTITY_MISMATCH');
    await Session.deleteMany({userId:user._id},{session:tx});
    await audit(tx,to==='admin'?'PLATFORM_GRANTED':to==='none'?'PLATFORM_REVOKED':'CMS_'+to.toUpperCase()+'_GRANTED',undefined,
      {targetId:user._id,area:'platform',changeId});
    return {mode:'apply',matched:1,changed:1};
  });
}
async function main() {
  const [file,option,...extra]=process.argv.slice(2);
  ensure(file && !extra.length && [undefined,'--dry-run','--apply'].includes(option));
  ensure(process.env.MONGODB_URI,400,'DATABASE_REQUIRED');
  const request=JSON.parse(fs.readFileSync(file,'utf8'));
  await mongoose.connect(process.env.MONGODB_URI,{autoIndex:false,autoCreate:false,serverSelectionTimeoutMS:7000});
  console.log(JSON.stringify(await changePlatformRole(request,option==='--apply')));
}
if (require.main===module) main().catch(e=>{
  console.error(e instanceof Fault?e.message:'ROLE_CHANGE_FAILED');
  process.exitCode=1;
}).finally(()=>mongoose.disconnect());
module.exports={changePlatformRole};
