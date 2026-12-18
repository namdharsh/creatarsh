'use strict';
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { once } = require('node:events');
const { randomBytes } = require('node:crypto');
const jwt = require('jsonwebtoken');
const { loadConfig } = require('../server/config/env');

// Isolate tests from both .env and inherited service settings.
for (const name of Object.keys(process.env)) {
  if (/^(?:MAX_INFLIGHT|SLOW_REQUEST_MS|LOG_REQUESTS|PORTAL_|OPERATIONS_|ANNUAL_|STOREFRONT_|IDENTITY_|SMTP_|MONGODB_|MANAGER_|CUSTOMER_|RAZORPAY_|CORS_|JWT_|PORT$)/.test(name)) delete process.env[name];
}
process.env.NODE_ENV = 'test';
process.env.LEGACY_PREVIEW = '1';
const secrets = { customer: randomBytes(32).toString('hex'), manager: randomBytes(32).toString('hex') };
process.env.CUSTOMER_JWT_SECRET = secrets.customer;
process.env.MANAGER_JWT_SECRET = secrets.manager;
const app = require('../server/server');
let server, origin;
before(async () => {
  server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  origin = 'http://127.0.0.1:' + server.address().port;
});
after(() => server.close());
const request = (path, options) => fetch(origin + path, options);
const bearer = token => ({ headers: { Authorization: 'Bearer ' + token } });
test('configuration rejects unsafe combinations without echoing inputs', () => {
  for (const invalid of [
    { NODE_ENV: 'production' }, { PORT: '0' }, { CORS_ORIGINS: '*' },
    { MANAGER_JWT_EXPIRES: 'forever' }, { MANAGER_INITIAL_USERNAME: 'demo' },
    { MONGODB_URI: 'mongodb://localhost/db', CUSTOMER_JWT_SECRET: secrets.customer, MANAGER_JWT_SECRET: secrets.customer },
    { RAZORPAY_KEY_ID: 'unsupported', RAZORPAY_KEY_SECRET: secrets.customer, RAZORPAY_WEBHOOK_SECRET: secrets.manager },
  ]) assert.throws(() => loadConfig(invalid), e => e.name === 'ConfigurationError' && !Object.values(secrets).some(s => e.message.includes(s)));
});
test('live is independent of readiness and protected API results are non-cacheable', async () => {
  for (const path of ['/health', '/api/health/live', '/api/health']) assert.equal((await request(path)).status, 200);
  for (const path of ['/ready','/api/health/ready','/api/public/content','/api/public/pricing','/api/public/tools']) {
    assert.equal((await request(path)).status, 503, path);
  }
  const response = await request('/api/customer/me');
  assert.equal(response.headers.get('cache-control'), 'no-store');
});
test('every customer/manager guarded route rejects anonymous requests', async () => {
  let checked = 0;
  for (const {route} of app._router.stack) {
    if (!route?.stack.some(handler => ['requireAdmin','requireManager','requireCustomer'].includes(handler.name))) continue;
    const path = route.path.replace(/:\w+/g, 'example');
    const method = Object.keys(route.methods)[0].toUpperCase();
    assert.equal((await request(path, {method})).status, 401, method + ' ' + path);
    checked++;
  }
  assert.ok(checked > 70);
});
for (const role of ['manager','customer']) test(role + ' rejects invalid or wrong-type sessions and fails closed with DB offline', async () => {
  const path = '/api/' + role + '/me';
  const sign = type => jwt.sign({sub:'example', type}, secrets[role], {expiresIn:'1m'});
  assert.equal((await request(path, bearer('invalid'))).status, 401);
  assert.equal((await request(path, bearer(sign('other')))).status, 401);
  assert.equal((await request(path, bearer(sign(role)))).status, 503);
});
test('strict origins, malformed JSON and missing webhook configuration', async () => {
  assert.equal((await request('/api/health',{headers:{Origin:'https://example.pages.dev'}})).status, 403);
  const allowed = await request('/api/health',{headers:{Origin:'http://localhost:5000'}});
  assert.equal(allowed.headers.get('access-control-allow-origin'),'http://localhost:5000');
  const post = {method:'POST',headers:{'content-type':'application/json'}};
  assert.equal((await request('/api/customer/login',{...post, body:'{'})).status, 400);
  assert.equal((await request('/api/webhooks/razorpay',{...post, body:'{}'})).status, 503);
  assert.equal((await request('/api/public/payment-config')).status,200);
  assert.equal((await (await request('/api/public/payment-config')).json()).enabled,false);
});
test('tools shell and assets are served with proper types', async () => {
  for (const [path, type] of [['/tools','html'],['/tools/tools.css','css'],['/tools/tools.js','javascript']]) {
    const res = await request(path);
    assert.equal(res.status, 200);
    assert.ok(res.headers.get('content-type').includes(type));
  }
});
test('authentication throttle is enforced by the actual app', async () => {
  for (let n=0; n<31; n++) {
    const res = await request('/api/manager/login', {method:'POST',headers:{'content-type':'application/json'},body:'{}'});
    assert.equal(res.status,n===30 ? 429 : 400);
  }
});
test('browser clients never retry against external API hosts', () => {
  const fs = require('node:fs');
  for (const file of ['customer/login.html','customer/register.html','customer/forgot-password.html',
    'customer/verify-email.html','customer/reset-password.html','customer/js/site.js',
    'customer/discovery/js/app.js','manager/js/manager.js']) {
    assert.doesNotMatch(fs.readFileSync(file,'utf8'), /onrender\.com|CREATARSH_API_URL/,file);
  }
});
test('service worker ignores authenticated and API requests', () => {
  const listeners = {};
  require('node:vm').runInNewContext(require('node:fs').readFileSync('customer/sw.js','utf8'),{
    self: {addEventListener: (key, fn) => {listeners[key] = fn;}}, location: {origin}, URL
  });
  for (const request of [new Request(origin+'/api/customer/me'), new Request(origin+'/',bearer('invalid'))]) {
    listeners.fetch({request,respondWith:()=>assert.fail('private request intercepted')});
  }
});
