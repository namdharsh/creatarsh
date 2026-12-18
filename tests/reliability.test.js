'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {EventEmitter}=require('node:events');
const {randomBytes}=require('node:crypto');
const {loadConfig}=require('../server/config/env');
const {requestLogger,logger}=require('../server/lib/logger');
const {createRateLimiter}=require('../server/middleware/rateLimit');
const {monitor}=require('../server/middleware/monitor');
const {healthRoutes}=require('../server/middleware/health');
const {createSecurityMiddleware}=require('../server/middleware/security');
const {object}=require('../server/storefront/media');
const express=require('express');
function response() {
  return Object.assign(new EventEmitter(),{
    headers:{},statusCode:200,
    setHeader(k,v){this.headers[k]=v;return this;},
    set(k,v){return this.setHeader(k,v);},
    status(s){this.statusCode=s;return this;},
    json(body){this.writableFinished=true;this.emit('finish');return body;}
  });
}
test('bounded operational settings and metadata only logs',()=>{
  for(const value of [{MAX_INFLIGHT:'-1'},{SLOW_REQUEST_MS:'30001'},{LOG_REQUESTS:'2'}]) assert.throws(()=>loadConfig(value));
  const lines=[],original=console.log;
  const marker=randomBytes(24).toString('hex');
  const req={headers:{'x-request-id':marker},method:'GET',query:{secret:marker},path:'/private/'+marker};
  const res=response();
  requestLogger(req,res,()=>{});
  assert.match(req.requestId,/^[a-f0-9-]{36}$/);
  assert.equal(res.headers['X-Request-Id'],req.requestId);
  try {
    console.log=line=>lines.push(line);
    logger.info('http_request',{...req,statusCode:200,message:marker,body:marker,password:marker,token:marker,area:marker});
  } finally {console.log=original;}
  assert.equal(lines.length,1);
  assert.ok(!lines[0].includes(marker));
  assert.deepEqual(Object.keys(JSON.parse(lines[0])).sort(),['event','level','method','requestId','statusCode','timestamp']);
});
test('capacity, recovery after disconnect and alert suppression',()=>{
  let time=0;
  const alerts=[];
  const m=monitor({maxInflight:1,slowMs:100},{error:name=>alerts.push(name),info:()=>{}},()=>time);
  const first=response(),req={path:'/api/v1/businesses/example',method:'POST'};
  m.handle(req,first,()=>{});
  for(let i=0;i<2;i++){
    const r=response();
    m.handle(req,r,()=>assert.fail());
    assert.equal(r.statusCode,503);
    assert.equal(r.headers['Retry-After'],'5');
  }
  time=123;
  first.emit('close');
  first.emit('finish');
  assert.equal(m.snapshot().inflight,0);
  assert.deepEqual(alerts,['capacity_exceeded','request_failed','slow_request']);
  assert.equal(m.snapshot().counters.tenant.requests,3);
  time=62000;
  const r=response();
  m.handle(req,r,()=>r.status(500).json({}));
  assert.equal(alerts.at(-1),'request_failed');
});
test('rate limiter fails closed on new keys when full',()=>{
  const limit=createRateLimiter({maxKeys:1,max:2});
  limit({ip:'first'},response(),()=>{});
  const other=response();
  limit({ip:'second'},other,()=>assert.fail());
  assert.equal(other.statusCode,429);
  assert.ok(+other.headers['Retry-After']>0);
});
test('active readiness coalesces requests, fails closed on failed DB ping and recovers',async()=>{
  let calls=0;
  const handlers={};
  healthRoutes({get:(key,value)=>{handlers[key]=value;}},{isDatabaseReady:()=>true,probe:async()=>{if(++calls===1) throw Error();}});
  const first=response(),second=response();
  await Promise.all([handlers['/ready']({},first),handlers['/ready']({},second)]);
  assert.equal(calls,1);
  assert.equal(first.statusCode,503);
  assert.equal(second.statusCode,503);
  const third=response();
  await handlers['/ready']({},third);
  assert.equal(third.statusCode,200);
});
test('secure headers apply to HTML and sensitive responses',async t=>{
  const app=express();
  app.use(...createSecurityMiddleware({isProduction:true,corsOrigins:['https://creatarsh.in']}));
  app.get('/api/test',(_,res)=>res.json({}));
  const server=app.listen(0,'127.0.0.1');
  t.after(()=>server.close());
  await require('node:events').once(server,'listening');
  const h=(await fetch('http://127.0.0.1:'+server.address().port+'/api/test')).headers;
  assert.match(h.get('content-security-policy'),/script-src 'self';/);
  assert.match(h.get('content-security-policy'),/frame-ancestors 'none'/);
  assert.match(h.get('strict-transport-security'),/max-age=/);
  assert.equal(h.get('x-content-type-options'),'nosniff');
  assert.equal(h.get('cache-control'),'no-store');
  assert.match(h.get('permissions-policy'),/camera=\(\)/);
});
test('object storage unavailable, oversized or mismatched media fail closed',async()=>{
  const key='0'.repeat(64)+'.png';
  const origin='https://objects.example.invalid';
  for(const load of [async()=>{throw Error();},async()=>new Response('',{status:503}),
    async()=>new Response('x',{headers:{'content-type':'image/png','content-length':'4194305'}}),
    async()=>new Response('not a png',{headers:{'content-type':'image/png'}})])
    await assert.rejects(object(key,origin,load));
});
test('offline pilot arithmetic rejects missing or duplicate inputs and uses integer paise',()=>{
  const {calculate}=require('../scripts/pilot-economics');
  const rows=['P1','P2','P3'].map(code=>({code,earnedPaise:100,refundPaise:10,deliveryMinutes:20,
    supportMinutes:10,loadedHourlyPaise:3,gatewayPaise:4,hostingPaise:2,otherDirectPaise:2}));
  assert.throws(()=>calculate([]));
  assert.throws(()=>calculate([rows[0],rows[0],rows[1]]));
  assert.throws(()=>calculate([...rows,{...rows[0],code:'P4',earnedPaise:0.5}]));
  assert.equal(calculate(rows).contributionPaise,'240');
  assert.equal(calculate(rows.map(r=>({...r,earnedPaise:0}))).contributionBasisPoints,null);
});
