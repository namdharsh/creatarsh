'use strict';
// Explicit opt-in only. Never accept a database URI from the shell or a .env file.
const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const { randomBytes } = require('node:crypto');
const { once } = require('node:events');
const fs = require('node:fs/promises');
const { createRequire } = require('node:module');
const net = require('node:net');
const os = require('node:os');
const path = require('node:path');
const { setTimeout: sleep } = require('node:timers/promises');
const secret = () => randomBytes(32).toString('hex');
const mongoose = createRequire(require.resolve('../server/server'))('mongoose');

const publicSite=process.argv.includes('--public');
const phase6=process.argv.includes('--phase6');
const phase5=phase6||process.argv.includes('--phase5');
const phase4=phase5||process.argv.includes('--phase4');
const phase3=phase4||process.argv.includes('--phase3');
const phase2=process.argv.includes('--phase2');
const phase1 = phase3 || phase2 || process.argv.includes('--phase1');
async function availablePort() {
  const server=net.createServer().listen(0,'127.0.0.1');
  await once(server,'listening');
  const port=server.address().port;
  await new Promise(resolve=>server.close(resolve));
  return port;
}

async function run() {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'creatarsh-test-'));
  const probe = net.createServer().listen(0, '127.0.0.1');
  await once(probe,'listening');
  const port = probe.address().port;
  await new Promise(resolve => probe.close(resolve));
  const db = spawn('mongod', [...(phase1?['--replSet','localtest']:[]),'--bind_ip','127.0.0.1','--dbpath',directory,'--port',String(port),
    '--setParameter','diagnosticDataCollectionEnabled=false'], {stdio:['ignore','pipe','ignore']});
  let server;
  try {
    // Only connect after this specific child confirms that it owns the port.
    await new Promise((resolve,reject) => {
      const timeout = setTimeout(() => reject(Error('Mongo startup timeout')),20000);
      db.once('error',reject);
      db.once('exit',()=>reject(Error('Mongo exited')));
      let tail = '';
      db.stdout.on('data',chunk=>{
        tail = (tail + chunk.toString()).slice(-16384);
        if (tail.includes('Waiting for connections')) { clearTimeout(timeout); resolve(); }
      });
      timeout.unref();
    });
    for (const key of Object.keys(process.env)) if (/^(MAX_INFLIGHT|SLOW_REQUEST_MS|LOG_REQUESTS|PORTAL_|OPERATIONS_|ANNUAL_|STOREFRONT_|IDENTITY_|SMTP_|MONGODB_|MANAGER_|CUSTOMER_|CORS_|RAZORPAY_|PORT$)/.test(key)) delete process.env[key];
    process.env.IDENTITY_ENABLED='0';
    const password = secret();
    Object.assign(process.env, {
      NODE_ENV:'test', MONGODB_URI:'mongodb://127.0.0.1:'+port+'/creatarsh_phase0',
      MANAGER_JWT_SECRET:secret(), CUSTOMER_JWT_SECRET:secret(),
      MANAGER_INITIAL_USERNAME:'demo-manager', MANAGER_INITIAL_PASSWORD:password
    });
    const messages=[];
    let httpPort=0;
    if(publicSite) {httpPort=await availablePort();process.env.PORT=String(httpPort);}
    if (phase1) {
      const client=new mongoose.mongo.MongoClient(process.env.MONGODB_URI+'?directConnection=true');
      try {
        const admin=client.db('admin');
        await admin.command({replSetInitiate:{_id:'localtest',members:[{_id:0,host:'127.0.0.1:'+port}]}});
        for (let i=0;i<100;i++) {
          if ((await admin.command({hello:1})).isWritablePrimary) break;
          await sleep(100);
        }
      } finally {await client.close();}
      httpPort=await availablePort();
      Object.assign(process.env,{PORT:String(httpPort),IDENTITY_ENABLED:'1',STOREFRONT_ENABLED:phase2?'1':'0',
        IDENTITY_ORIGIN:'http://127.0.0.1:'+httpPort, SMTP_HOST:'127.0.0.1',SMTP_FROM:'accounts@creatarsh.in'});
      if(phase5) process.env.PORTAL_ENABLED='1';
      if(phase4) process.env.OPERATIONS_ENABLED='1';
      if(phase3) Object.assign(process.env,{ANNUAL_ENABLED:'1',ANNUAL_KEY_ID:'rzp_test_'+secret(),
        ANNUAL_KEY_SECRET:secret(),ANNUAL_WEBHOOK_SECRET:secret()});
      if (phase2) {
        const output=require('node:child_process').execFileSync(process.execPath,
          [require.resolve('../server/storefront/preflight')],{env:process.env,encoding:'utf8',timeout:18000});
        assert.equal(JSON.parse(output).collectionsToCreate,2);
        const check=new mongoose.mongo.MongoClient(process.env.MONGODB_URI);
        try {
          const names=(await check.db().listCollections({},{nameOnly:true}).toArray()).map(c=>c.name);
          assert.ok(!names.some(name=>name.startsWith('storefront')));
        } finally {await check.close();}
        console.log('PASS fresh database CLI preflight created no storefront collections');
      }
      // Test transport only. Exercise the real mail adapter and capture links in memory.
      createRequire(require.resolve('../server/server'))('nodemailer').createTransport=()=>({
        sendMail:async message=>{
          if (message.to==='offline@example.invalid') throw Error();
          const link=message.text.match(/#(verify|recover|join|elevate|claim)=([\w-]{43})/);
          if (link) messages.push({email:message.to,type:link[1],token:link[2]});
          return {accepted:[message.to]};
        }
      });
    }
    if(process.argv.includes('--stage')) {await require('./stage-drill').run(mongoose);return;}
    const app = require('../server/server');
    server = app.listen(httpPort,'127.0.0.1');
    await once(server,'listening');
    const base = 'http://127.0.0.1:'+server.address().port;
    async function check(url, expected, body, token) {
      const headers = { 'Content-Type':'application/json' };
      if (token) headers.Authorization = 'Bearer ' + token;
      const res = await fetch(base + url, {method:body?'POST':'GET',headers,body:JSON.stringify(body),signal:AbortSignal.timeout(6000)});
      assert.equal(res.status,expected,url);
      console.log(url, res.status);
      return res.json();
    }
    await mongoose.connection.asPromise();
    const { Manager, Customer, Service, ServicePackage } = mongoose.models;
    for (let i=0; i<100 && !(await Manager.exists({}) && await Service.exists({isDigitalTool:true}) && await ServicePackage.exists({})); i++) await sleep(100);
    if (phase1) {
      for(let i=0;i<100;i++) {
        if ((await fetch(base+'/ready')).ok) break;
        await sleep(100);
      }
      await check('/ready',200);
      const browser=process.argv.includes('--browser');
      const suite=phase6?(browser?'./care-browser':'./care-integration'):phase5?(browser?'./portal-browser':'./portal-integration'):phase4?(browser?'./operations-browser':'./operations-integration'):phase3?(browser?'./annual-browser':'./annual-integration'):phase2?(browser?'./storefront-browser':'./storefront-integration'):(browser?'./workspace-browser':'./identity-integration');
      await require(suite).run(base,messages,mongoose);
      return;
    }
    await check('/ready',200);
    if(publicSite){
      const {token}=await check('/api/manager/login',200,{username:'demo-manager',password});
      await require('./public-browser').run(base,token,mongoose);
      return;
    }
    await check('/api/public/content',200);
    assert.ok((await check('/api/public/tools',200)).count > 0);
    assert.ok((await check('/api/public/pricing',200)).packages.length > 0);
    const account = { name:'Demo Customer', email:'demo@example.invalid', password };
    await check('/api/customer/register',201,account);
    await check('/api/customer/register',409,account);
    const {token: customer} = await check('/api/customer/login',200,account);
    const {token: manager} = await check('/api/manager/login',200,{username:'demo-manager',password});
    assert.ok(customer && manager);
    await check('/api/customer/me',200,undefined,customer);
    const {Customer:Client,Project,Invoice,Order}=mongoose.models;
    const person=await Client.findOne({email:account.email});
    const unrelated=new mongoose.Types.ObjectId();
    const foreign=await Project.create({projectId:'different',name:'PRIVATE PROJECT',customer:unrelated});
    await Invoice.create({invoiceId:'private-check',customer:person._id,project:foreign._id});
    const rows=await check('/api/customer/invoices',200,undefined,customer);
    assert.equal(rows[0].project,null);
    await Order.create({orderId:'legacy-check',customer:person._id,amount:0,razorpaySignature:secret()});
    const exportData=await check('/api/customer/profile/export',200,undefined,customer);
    assert.equal(exportData.projects.length,0);
    assert.ok(!JSON.stringify(exportData).match(/passwordHash|razorpaySignature/));
    await check('/api/manager/dashboard',200,undefined,manager);
    await check('/api/manager/me',401,undefined,customer);
    await check('/api/customer/me',401,undefined,manager);
    await check('/api/customer/payments/razorpay/order',503,{},customer);
    await Manager.updateOne({username:'demo-manager'},{$set:{active:false}});
    await Customer.updateOne({email:account.email},{$set:{active:false}});
    await check('/api/manager/me',401,undefined,manager);
    await check('/api/customer/me',401,undefined,customer);
    console.log('PASS: disposable database, registration, role separation, disabled users and disabled checkout.');
  } finally {
    server?.close();
    await mongoose.disconnect();
    if (db.pid && db.exitCode === null && db.signalCode === null) {
      const stopped = once(db,'exit');
      db.kill('SIGTERM');
      await stopped;
    }
    await fs.rm(directory,{recursive:true,force:true});
  }
}
run().catch(error => {
  if (phase1||publicSite) console.error(String(error.stack).split('\n').filter(l=>l.includes(' at ') && l.includes('/tests/')).slice(0,4));
  console.error('Local integration failed. Check mongod on PATH and the last reported step.', error.code || error.name);
  process.exitCode = 1;
});
