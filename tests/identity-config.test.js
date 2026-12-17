'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {randomBytes}=require('node:crypto');
const {loadConfig}=require('../server/config/env');
const {cookies}=require('../server/identity/sessions');
const {password,email,id,fields}=require('../server/identity/validation');
const random=()=>randomBytes(32).toString('hex');
const production={NODE_ENV:'production',MONGODB_URI:'mongodb://127.0.0.1/test',
  CUSTOMER_JWT_SECRET:random(),MANAGER_JWT_SECRET:random(),CORS_ORIGINS:'https://creatarsh.in',
  IDENTITY_ENABLED:'1',IDENTITY_ORIGIN:'https://creatarsh.in',LEGACY_PREVIEW:'1',
  SMTP_HOST:'mail.example.invalid',SMTP_FROM:'accounts@creatarsh.in',SMTP_USER:'test',SMTP_PASSWORD:random()};
test('workspace rollout requires exact origin, database and production mail configuration',()=>{
  assert.equal(loadConfig({}).identityEnabled,false);
  assert.equal(loadConfig(production).legacyPreview,false);
  for(const change of [{IDENTITY_ORIGIN:'https://app.creatarsh.in'},{SMTP_PASSWORD:''},{SMTP_FROM:'a@other.invalid'},
    {MONGODB_URI:''},{IDENTITY_ENABLED:'true'},{IDENTITY_ORIGIN:'http://127.0.0.1:5000'}]) {
    assert.throws(()=>loadConfig({...production,...change}),{name:'ConfigurationError'});
  }
});
test('production cookie uses the host prefix, TLS and an absolute lifetime',()=>{
  const old=process.env.CUSTOMER_JWT_SECRET;
  try {
    process.env.CUSTOMER_JWT_SECRET=random();
    const cookie=cookies(loadConfig(production));
    let options;
    const csrf=cookie.set({cookie:(name,key,settings)=>{
      assert.equal(name,'__Host-creatarsh');
      options=settings;
    }},random());
    assert.equal(csrf.length,43);
    assert.deepEqual(options,{secure:true,httpOnly:true,sameSite:'lax',path:'/',maxAge:43200000});
  } finally {
    if (old===undefined) delete process.env.CUSTOMER_JWT_SECRET;
    else process.env.CUSTOMER_JWT_SECRET=old;
  }
});
test('input contracts reject unknown fields, query operators and bcrypt truncation',()=>{
  for(const check of [()=>email('a@b.in\r\nx'),()=>id({$ne:null}),()=>fields({role:'admin'},['name']),
    ()=>password('x'.repeat(73)),()=>password('€'.repeat(25)),()=>password(' '.repeat(12))]) {
    assert.throws(check);
  }
  assert.equal(email(' User@Example.Invalid '),'user@example.invalid');
});
