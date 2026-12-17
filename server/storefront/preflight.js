'use strict';
// Read-only rollout check. Never import the Express server or its connection-time seeds.
const mongoose=require('mongoose');
const {loadConfig}=require('../config/env');
const {validate,pathsFor}=require('./schema');
const {current}=require('./repository');
async function preflight(config) {
  const db=mongoose.connection.db;
  const hello=await db.admin().command({hello:1});
  if(!hello.setName && hello.msg!=='isdbgrid') throw Error('TRANSACTIONS_REQUIRED');
  const collections=(await db.listCollections({},{nameOnly:true}).toArray()).map(c=>c.name);
  const head=collections.includes('storefrontheads');
  const revisions=collections.includes('storefrontrevisions');
  if(head!==revisions) throw Error('PARTIAL_SETUP');
  let site,version;
  if(head) {
    const indexes=await db.collection('storefrontrevisions').indexes();
    if(!indexes.some(i=>i.unique && i.key.number===1 && Object.keys(i.key).length===1)) throw Error('CHECK_INDEXES');
    ({site,number:version}=await current());
  } else {
    site=require('./starter');
    version=0;
  }
  validate(site,config);
  return {mode:'dry-run',version,collectionsToCreate:head?0:2,publicPaths:pathsFor(site).length,
    pending:head?await db.collection('storefrontrevisions').countDocuments({status:'scheduled'}):0};
}
async function main() {
  const config=loadConfig({...process.env,STOREFRONT_ENABLED:'1'});
  await mongoose.connect(config.mongoUri,{autoIndex:false,autoCreate:false,serverSelectionTimeoutMS:7000});
  console.log(JSON.stringify(await preflight(config)));
}
if(require.main===module) main().catch(()=>{
  console.error('Storefront preflight failed. Check environment, replica set, collection names, indexes and published data.');
  process.exitCode=1;
}).finally(()=>mongoose.disconnect());
module.exports={preflight};
