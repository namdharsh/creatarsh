'use strict';
// Rehearse the previous application with the patched dependency tree throughout.
// Only a synthetic replica set and loopback listener from local-mongo.js are used.
const {spawn,execFileSync}=require('node:child_process');
const {once}=require('node:events');
const {setTimeout:sleep}=require('node:timers/promises');
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const path=require('node:path');
const os=require('node:os');
const {randomBytes}=require('node:crypto');
const previous='3de3538baec604e112e6f3cad0ce6eec40af1dff';
async function run(mongoose) {
  const source=path.resolve(__dirname,'..');
  assert.equal(process.env.NODE_ENV,'test');
  assert.match(process.env.MONGODB_URI,/^mongodb:\/\/127\.0\.0\.1:\d+\/creatarsh_phase0$/);
  const folder=await fs.mkdtemp(path.join(os.tmpdir(),'release-drill-'));
  const old=path.join(folder,'old');
  const env={NODE_ENV:'test',PATH:process.env.PATH};
  for(const k of ['PORT','MONGODB_URI','IDENTITY_ENABLED','IDENTITY_ORIGIN','SMTP_HOST','SMTP_FROM','CUSTOMER_JWT_SECRET','MANAGER_JWT_SECRET'])
    env[k]=process.env[k];
  const base='http://127.0.0.1:'+env.PORT;
  assert.equal(base,env.IDENTITY_ORIGIN);
  const client=new mongoose.mongo.MongoClient(env.MONGODB_URI);
  try {
    const git=(...args)=>execFileSync('git',args,{cwd:source,stdio:'ignore',env:{PATH:env.PATH,GIT_INDEX_FILE:path.join(folder,'index')}});
    git('read-tree',previous);
    git('checkout-index','--all','--prefix='+old+'/');
    await fs.symlink(path.resolve(source,'node_modules'),path.resolve(old,'node_modules'),'dir');
    await client.connect();
    const db=client.db();
    const marker=randomBytes(16).toString('hex');
    for(const [name,cwd] of [['prior',old],['candidate',source],['rollback',old]]) {
      const child=spawn(process.execPath,['server/server.js'],{cwd,env,stdio:'ignore'});
      try {
        let ready=false;
        for(let i=0;i<150;i++) {
          assert.equal(child.exitCode,null);
          const response=await fetch(base+'/ready',{signal:AbortSignal.timeout(2000)}).catch(()=>null);
          if(response?.ok) {ready=true;break;}
          await sleep(100);
        }
        assert.ok(ready);
        assert.equal((await fetch(base+'/health')).status,200);
        assert.equal((await fetch(base+'/workspace')).status,200);
        assert.equal((await fetch(base+'/api/v1/personal/care')).status,name==='candidate'?401:404);
        if(name==='prior') await db.collection('releasecanaries').insertOne({marker});
        assert.ok(await db.collection('releasecanaries').findOne({marker}));
        if(name!=='prior') {
          const created=await db.collection('supportcases').indexes();
          assert.ok(created.some(index=>index.key.businessId===1));
        }
        console.log('PASS local stage',name,'ready, workspace, anonymous boundary, data canary');
      } finally {
        if(child.exitCode===null&&child.signalCode===null) {
          const ended=once(child,'exit');
          child.kill('SIGTERM');
          const timer=setTimeout(()=>child.kill('SIGKILL'),12000);
          try {
            const [code,signal]=await ended;
            assert.ok(name==='candidate'?code===0:code===0||signal==='SIGTERM');
          } finally {clearTimeout(timer);}
        }
      }
    }
  } finally {
    await client.close();
    await fs.rm(folder,{recursive:true,force:true});
  }
}
module.exports={run};
