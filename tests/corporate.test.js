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
  for (const path of ['/login','/register','/account','/services','/tools','/contact']) {
    const res = await fetch(base + path, {redirect:'manual'});
    assert.equal(res.status,302);
    assert.equal(res.headers.get('location'), path==='/contact' ? '/#contact' : '/#ecosystem');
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
