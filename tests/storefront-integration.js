'use strict';
const assert=require('node:assert/strict');
const {setTimeout:sleep}=require('node:timers/promises');
const {account}=require('./storefront-fixtures');
const {pathsFor}=require('../server/storefront/schema');
const {publishDue}=require('../server/storefront/service');
const {createHash}=require('node:crypto');
const {object}=require('../server/storefront/media');

async function run(base,messages,mongoose) {
  const {IdentityAudit,StorefrontRevision,ServicePackage}=mongoose.models;
  const {preflight}=require('../server/storefront/preflight');
  const before=await preflight({});
  assert.equal(before.version,1);
  assert.equal(before.collectionsToCreate,0);
  console.log('PASS read-only preflight and initial version');
  const publicPage=path=>fetch(base+path,{redirect:'manual'});
  const live=async()=> (await (await publicPage('/api/v1/storefront')).json()).version;
  const rev='/cms/revisions';
  const editor=await account(base,messages,'riya','editor');
  const publisher=await account(base,messages,'kabir','publisher');
  const owner=await account(base,messages,'ash');
  const business=await owner.api('/businesses',{name:'Demo'});
  await owner.api('/workspaces/switch',{businessId:business.id});
  for(const path of ['/cms',rev+'/1']) {
    assert.equal((await publicPage('/api/v1'+path)).status,401);
    await owner.api(path,undefined,403);
  }
  assert.equal((await publicPage('/admin')).status,303);
  assert.equal((await owner.page('/admin')).status,403);
  assert.equal((await editor.page('/admin')).status,200);
  assert.equal((await publicPage('/api/v1/storefront?draft=1')).status,400);
  await editor.api('/platform/audit',undefined,403);
  const original=(await editor.api(rev+'/1')).site;
  for(const path of pathsFor(original)) {
    const res=await publicPage(path);
    assert.equal(res.status,200);
    assert.ok((await res.text()).includes('rel="canonical" href="https://creatarsh.in'+path+'"'));
  }
  for(const path of ['/products/missing','/tools/resume/tests/smoke-test.js','/pages/unknown','/legal/admin'])
    assert.equal((await publicPage(path)).status,404);
  assert.equal((await fetch(base+'/api/public/leads',{method:'POST',headers:{origin:base,'content-type':'application/json'},
    body:JSON.stringify({name:'Test',email:'test@example.invalid',requirements:'<script>'})})).status,400);
  assert.equal((await publicPage('/buy')).headers.get('location'),'/pricing');
  assert.equal((await publicPage('/tools/resume/')).status,200);
  assert.equal((await publicPage('/tools/resume/templates.html')).status,200);
  console.log('PASS canonical public routes, aliases, tool files and CMS role separation');
  const initialPackages=await ServicePackage.find().select('price bookingAmount').lean();
  const site=structuredClone(original);
  site.home.title='Private meadow';
  site.home.seoTitle='Meadow collection';
  site.products[0].title='Design studio';
  site.navigation[0].label='Our products';
  site.plans[0].title='Design plan';
  site.plans[0].price='Annual INR';
  site.plans[0].paise=105025;
  site.banners=[{title:'New announcement',label:'Meet us',path:'/contact'}];
  site.policies[0].body='Policy revision';
  site.tools[0].summary='Tool update';
  site.media.push({slug:'mark',alt:'Approved image',source:'creatarsh-logo.jpg'});
  site.pages.push({...site.pages[0],slug:'exclusive',title:'Private release',media:'mark'});
  const create=(base,site,expected,headers)=>editor.api(rev,{base,site},expected,headers);
  await create(1,site,403,{'x-csrf-token':''});
  await create(1,site,403,{origin:'https://invalid.example'});
  for(const change of [
    x=>x.home.title='<script>alert(1)</script>',x=>x.navigation[0].path='//other.invalid',
    x=>x.navigation[0].path='/admin',x=>x.home.title='javascript:go',
    x=>x.tools[0].launcher='other',x=>x.sections[0].body='<img onerror=bad>',
    x=>x.plans[0].paise=-123,x=>x.plans[0].paise=123.5,x=>x.plans[0].paise='123',x=>x.plans[0].amount=1,x=>x.plans[0].product='unknown',
    x=>x.media[0].source='../../.env',x=>x.home.media='missing',x=>x.pages.push(x.pages[0]),
    x=>x.home.seoTitle='</title>',x=>x.home.customCss='*{}',x=>x.secret='x',x=>x.roles=['admin'],
    x=>x.navigation[0].path='/tools/resume/app.js',x=>x.media[0].source='icon.svg',
    x=>x.home.title={$ne:null},x=>x.tools[0].launcher='__proto__'
  ]) {
    const bad=structuredClone(site);
    change(bad);
    await create(1,bad,400);
  }
  assert.equal(await StorefrontRevision.countDocuments(),1);
  const draft=await create(1,site);
  const request=(who,n,op,expected=200,body={})=>who.api(rev+'/'+n+'/'+op,body,expected);
  assert.equal(draft.number,2);
  const preview='/admin/preview/2';
  assert.equal((await publicPage(preview)).status,401);
  assert.equal((await owner.page(preview)).status,403);
  assert.equal((await publicPage(preview+'/media/mark')).status,401);
  const checkPreview=await editor.page(preview);
  assert.match(checkPreview.headers.get('cache-control'),/no-store/);
  assert.match(await checkPreview.text(),/Private meadow/);
  assert.equal((await editor.page(preview+'/media/mark')).status,200);
  assert.equal((await editor.page(preview+'?path=//invalid.example')).status,404);
  assert.equal((await publicPage('/pages/exclusive')).status,404);
  assert.equal((await publicPage('/media/mark')).status,404);
  for (const path of ['/','/search?q=release','/sitemap.xml','/api/v1/storefront']) {
    assert.doesNotMatch(await (await publicPage(path)).text(),/Private meadow|Private release|Design studio|pages\/exclusive/);
  }
  console.log('PASS CSRF, unsafe content, invalid references, draft privacy, protected preview and media');
  await request(owner,2,'submit',403);
  await request(editor,2,'publish',409);
  await request(editor,2,'submit');
  await request(editor,2,'approve',403);
  await request(publisher,2,'approve',403);
  await publisher.elevate();
  await request(publisher,2,'approve');
  await request(editor,2,'publish',403);
  await editor.elevate();
  await request(editor,2,'publish');
  assert.equal(await live(),2);
  assert.match(await (await publicPage('/')).text(),/Private meadow/);
  assert.match(await (await publicPage('/')).text(),/<title>Meadow collection/);
  assert.match(await (await publicPage('/pricing')).text(),/1,050.25/);
  assert.match(await (await publicPage('/tools')).text(),/Tool update/);
  assert.match(await (await publicPage('/legal/acceptable-use')).text(),/Policy revision/);
  assert.match(await (await publicPage('/search?q=release')).text(),/Private release/);
  assert.deepEqual(await ServicePackage.find().select('price bookingAmount').lean(),initialPackages);
  await request(editor,1,'rollback',403,{expectedLive:2});
  await request(publisher,1,'rollback',409,{expectedLive:1});
  await request(publisher,1,'rollback',200,{expectedLive:2});
  assert.equal(await live(),3);
  assert.doesNotMatch(await (await publicPage('/')).text(),/Private meadow/);
  await create(2,site,409);
  console.log('PASS approval and step-up, immediate publication without restart, display-only prices and audited rollback');
  const approved=async base=>{
    const {number}=await create(base,site);
    await request(editor,number,'submit');
    await request(publisher,number,'approve');
    return number;
  };
  const self=await publisher.api(rev,{base:3,site});
  await request(publisher,self.number,'submit');
  await request(publisher,self.number,'approve',403);
  await request(publisher,self.number,'withdraw');
  const one=await approved(3),two=await approved(3);
  const schedule=(num,delay,status)=>request(editor,num,'schedule',status,{scheduledFor:new Date(Date.now()+delay).toISOString()});
  await schedule(one,-500,400);
  await schedule(one,500);
  await schedule(two,600);
  assert.equal(await live(),3);
  await sleep(700);
  await Promise.all([publishDue({}),publishDue({})]);
  assert.equal(await live(),one);
  assert.equal((await editor.api(rev+'/'+two)).status,'stale');
  const pending=await approved(one);
  await schedule(pending,350);
  await publisher.change('publisher','none');
  await publisher.api('/cms',undefined,401);
  await sleep(450);
  await publishDue({});
  assert.equal(await live(),one);
  assert.equal((await editor.api(rev+'/'+pending)).status,'stale');
  assert.ok(await IdentityAudit.exists({area:'platform',action:'CMS_ROLLBACK'}));
  assert.equal(await IdentityAudit.countDocuments({action:'CMS_SCHEDULE_PUBLISHED'}),1);
  console.log('PASS independent review, withdrawal, scheduled publish, duplicate workers, stale bases and role revocation');
  const bytes=require('node:fs').readFileSync('customer/assets/creatarsh-logo.png');
  const key=createHash('sha256').update(bytes).digest('hex')+'.png';
  const origin='https://storage.example.invalid';
  const adapter=async(url,init)=>{
    assert.equal(init.redirect,'error');
    assert.ok(url.startsWith(origin+'/creatarsh-public/'));
    return new Response(bytes,{headers:{'content-type':'image/png'}});
  };
  assert.equal((await object(key,origin,adapter)).data.length,bytes.length);
  await assert.rejects(object('0'.repeat(64)+'.png',origin,adapter));
  await assert.rejects(object('../other',origin,adapter));
  await assert.rejects(object(key,origin,async()=>new Response('<svg/>',{headers:{'content-type':'image/svg+xml'}})));
  console.log('PASS media adapter filename, type, hash and fixed-origin controls with local fixture');
}
module.exports={run};
