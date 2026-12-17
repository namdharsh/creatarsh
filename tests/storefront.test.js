'use strict';
const assert=require('node:assert/strict');
const {test}=require('node:test');
const {loadConfig}=require('../server/config/env');
const {validate,pathsFor}=require('../server/storefront/schema');
const {render}=require('../server/storefront/views');
const starter=require('../server/storefront/starter');
test('storefront defaults off and rejects unsafe activation or media origins',()=>{
  assert.equal(loadConfig({}).storefrontEnabled,false);
  assert.throws(()=>loadConfig({STOREFRONT_ENABLED:'1'}));
  assert.throws(()=>loadConfig({STOREFRONT_ENABLED:'yes'}));
  for(const value of ['http://storage.invalid','https://creatarsh.in','https://sub.creatarsh.in',
    'https://storage.invalid/path','https://127.0.0.1','https://storage.invalid?query=1']) {
    assert.throws(()=>loadConfig({STOREFRONT_MEDIA_ORIGIN:value}));
  }
});
test('all starter pages have one H1, a canonical link and no inline script',()=>{
  const pages=pathsFor(validate(starter));
  assert.equal(new Set(pages).size,pages.length);
  for(const url of pages) {
    const html=render(starter,url);
    assert.equal(html.match(/<h1>/g)?.length,1);
    assert.ok(html.includes('rel="canonical" href="https://creatarsh.in'+url+'"'));
    assert.doesNotMatch(html,/<script>(?!<)| onclick=/);
  }
});
test('search escapes user input and rejects operator objects',()=>{
  const html=render(starter,'/search','"><svg onload=bad>');
  assert.doesNotMatch(html,/<svg onload/);
  assert.match(html,/No matches/);
  assert.throws(()=>render(starter,'/search',{$ne:null}));
});
test('allowlisted schema excludes executable settings and payment authority',()=>{
  for(const mutation of [x=>x.security={},x=>x.plans[0].acceptedQuoteId='bad',x=>x.tools[0].launcher='custom',
    x=>x.pages[0].body='<iframe>',x=>x.home.path='https://creatarsh.in/login',x=>x.home.media='missing',
    x=>x.policies[0].body='data:text/html',x=>x.media[0].source='file.svg']) {
    const site=structuredClone(starter);
    mutation(site);
    assert.throws(()=>validate(site));
  }
});
test('preview remains on private routes and carries no live metadata or enquiry action',()=>{
  const page=render(starter,'/',undefined,14);
  assert.match(page,/href="\/admin\/preview\/14\?path=%2Fproducts"/);
  assert.doesNotMatch(page,/rel="canonical"/);
  assert.doesNotMatch(render(starter,'/contact',undefined,14),/id="enquiry"/);
});
