'use strict';
// Only called with the disposable replica owned by tests/local-mongo.js.
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const path=require('node:path');
const os=require('node:os');
const crypto=require('node:crypto');
const hash=b=>crypto.createHash('sha256').update(b).digest('hex');
async function drill(mongoose,a,b) {
  assert.equal(process.env.NODE_ENV,'test');
  assert.match(process.env.MONGODB_URI,/^mongodb:\/\/127\.0\.0\.1:\d+\/creatarsh_phase0$/);
  const client=mongoose.connection.getClient(),source=mongoose.connection.db;
  assert.equal(source.databaseName,'creatarsh_phase0');
  assert.equal(mongoose.connection.host,'127.0.0.1');
  assert.equal((await source.command({hello:1})).setName,'localtest');
  const {EJSON,ObjectId}=mongoose.mongo.BSON;
  const serialize=v=>Buffer.from(EJSON.stringify(v,{relaxed:false}));
  const read=async db=>{
    const names=(await db.listCollections({},{nameOnly:true}).toArray()).map(c=>c.name).sort();
    const entries=[];
    for(const name of names) {
      const c=db.collection(name);
      const indexes=(await c.listIndexes().toArray()).map(({v,ns,...index})=>index).sort((a,b)=>a.name.localeCompare(b.name));
      entries.push({name,indexes,rows:await c.find().sort({_id:1}).toArray()});
    }
    return entries;
  };
  const folder=await fs.mkdtemp(path.join(os.tmpdir(),'care-drill-'));
  const file=path.join(folder,'fixture.enc');
  const key=crypto.randomBytes(32),iv=crypto.randomBytes(12);
  const start=performance.now();
  try {
    const before=await read(source);
    const bytes=serialize(before);
    const writer=crypto.createCipheriv('aes-256-gcm',key,iv);
    const body=Buffer.concat([writer.update(bytes),writer.final()]);
    await fs.writeFile(file,Buffer.concat([iv,writer.getAuthTag(),body]),{mode:0o600,flag:'wx'});
    const decrypt=data=>{
      const reader=crypto.createDecipheriv('aes-256-gcm',key,data.subarray(0,12));
      reader.setAuthTag(data.subarray(12,28));
      return Buffer.concat([reader.update(data.subarray(28)),reader.final()]);
    };
    const backup=await fs.readFile(file);
    const damaged=Buffer.from(backup);
    damaged[28]^=1;
    assert.throws(()=>decrypt(damaged));
    const checkpoint=performance.now();
    const copy=client.db('restore_'+crypto.randomBytes(12).toString('hex'));
    assert.equal((await copy.listCollections().toArray()).length,0);
    const clean=decrypt(backup);
    assert.equal(hash(clean),hash(bytes));
    for(const {name,indexes,rows} of EJSON.parse(clean.toString(),{relaxed:false})) {
      const collection=await copy.createCollection(name);
      if(rows.length) await collection.insertMany(rows);
      const secondary=indexes.filter(i=>i.name!=='_id_');
      if(secondary.length) await collection.createIndexes(secondary);
    }
    const after=await read(copy);
    assert.equal(hash(serialize(after)),hash(bytes),'Restored collections or indexes changed');
    const cases=copy.collection(mongoose.models.SupportCase.collection.name);
    const example=await cases.findOne({businessId:new ObjectId(a)});
    assert.ok(example);
    assert.equal(await cases.countDocuments({_id:example._id,businessId:new ObjectId(b)}),0);
    assert.equal((await cases.updateOne({_id:example._id,businessId:new ObjectId(b)},{$set:{hold:true}})).matchedCount,0);
    console.log('PASS encrypted restore, tamper rejection, full content + index digest, scoped filter',JSON.stringify({
      collections:after.length,documents:after.reduce((n,c)=>n+c.rows.length,0),indexes:after.reduce((n,c)=>n+c.indexes.length,0),
      backupMs:Math.round(checkpoint-start),restoreAndVerifyMs:Math.round(performance.now()-checkpoint)
    }));
  } finally {
    key.fill(0);
    await fs.rm(folder,{recursive:true,force:true});
  }
}
module.exports={drill};
