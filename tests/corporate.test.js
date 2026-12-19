'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const {once} = require('node:events');
for (const key of Object.keys(process.env)) {
  if (/^(?:MAX_INFLIGHT|SLOW_REQUEST_MS|LOG_REQUESTS|PORTAL_|OPERATIONS_|ANNUAL_|STOREFRONT_|IDENTITY_|SMTP_|MONGODB_|MANAGER_|CUSTOMER_|RAZORPAY_|CORS_|JWT_|PORT$|LEGACY_PREVIEW$)/.test(key)) delete process.env[key];
}
process.env.NODE_ENV = 'test';
const app = require('../server/server');
const { loadConfig } = require('../server/config/env');

test('corporate website remains the default and manager has no redirect loop', async t => {
  const server = app.listen(0, '127.0.0.1');
  t.after(() => server.close());
  await once(server,'listening');
  const base = 'http://127.0.0.1:' + server.address().port;
  assert.match(await (await fetch(base+'/')).text(), /corporate\.js/);
  for (const path of ['/login','/register','/account']) {
    const res = await fetch(base + path, {redirect:'manual'});
    assert.equal(res.status,302);
    assert.equal(res.headers.get('location'), '/');
  }
  assert.equal((await fetch(base+'/customer/account.html')).status,404);
  for (const path of ['/manager','/manager/']) {
    const res = await fetch(base+path);
    assert.equal(res.status,200);
    assert.match(await res.text(), /js\/manager\.js/);
  }
  assert.equal((await fetch(base+'/api/manager/site',{method:'PUT'})).status,401);
});

test('legacy page preview cannot be enabled in production', () => {
  const cfg = loadConfig({NODE_ENV:'production', LEGACY_PREVIEW:'1', MONGODB_URI:'mongodb://localhost/test',
    CORS_ORIGINS:'https://creatarsh.in',MANAGER_JWT_SECRET:'a'.repeat(32),CUSTOMER_JWT_SECRET:'b'.repeat(32)});
  assert.equal(cfg.legacyPreview,false);
});

test('public routes render server-side with canonical links, sitemap and real 404s',async t=>{
  const server=app.listen(0,'127.0.0.1');
  t.after(()=>server.close());
  await once(server,'listening');
  const get=path=>fetch('http://127.0.0.1:'+server.address().port+path,{redirect:'manual'});
  const sitemap=await (await get('/sitemap.xml')).text();
  for(const path of ['/','/services','/products','/about','/contact','/faq','/pricing','/ecosystem',
    '/portfolio','/tools','/services/web-development','/products/business-systems']){
    const response=await get(path);
    assert.equal(response.status,200,path);
    const body=await response.text();
    assert.ok(body.includes('rel="canonical" href="https://creatarsh.in'+path+'"'),path);
    assert.ok(sitemap.includes('<loc>https://creatarsh.in'+path+'</loc>'));
    assert.doesNotMatch(body,/\{\{\w+\}\}/);
    assert.equal((body.match(/<h1\b/g)||[]).length,1);
  }
  for(const path of ['/services/missing','/products/missing','/portfolio/missing','/tools/resume/tests/smoke-test.js']){
    assert.equal((await get(path)).status,404);
  }
  assert.equal((await get('/service/web-development')).headers.get('location'),'/services/web-development');
  assert.equal((await get('/tools/resume/templates.html')).status,200);
});

test('public templates escape CMS fields and exclude hidden records from pages and links',()=>{
  const {catalogue}=require('../server/corporate/catalogue');
  const {render,link}=require('../server/corporate/views');
  const data=catalogue({site:{heroTitle:'<script>alert(0)</script>',navigation:[{url:'javascript:bad()',label:'danger'}],
    theme:{text:'#ffffff;" onclick="break()'},products:[{name:'Hidden product'}],
    sectionVisibility:{products:false,ecosystem:false,capabilities:false}},
    services:[{title:'One & two'},{title:'One two'}],projects:[]});
  const html=render(data,'/',{});
  assert.match(html,/&lt;script&gt;/);
  assert.doesNotMatch(html,/javascript:|onclick=|Hidden product|workspace-preview|href="\/products"/);
  assert.ok(!data.paths.includes('/products/hidden-product'));
  assert.ok(data.paths.includes('/services/one-two-2'));
  assert.match(render(data,'/products',{}),/noindex/);
  assert.equal(link('/#capabilities'),'/services');
  assert.equal(link('/#division-tools'),'/ecosystem#division-tools');
  assert.equal(link('//example.invalid'),'/contact');
  assert.equal(link('https://admin.creatarsh.in'),'/contact');
  assert.equal(link('https://creatarsh.in/about'),'/about');
});
