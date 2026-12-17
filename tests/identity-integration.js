'use strict';
const assert=require('node:assert/strict');
const {randomBytes}=require('node:crypto');
const {changePlatformRole}=require('../server/identity/platform');
const {migrate}=require('../server/identity/migrate');
const {digest}=require('../server/identity/validation');
const {execFileSync}=require('node:child_process');
const fs=require('node:fs');
const path=require('node:path');
const os=require('node:os');

// Run the operator entry point in an isolated process, with no application .env.
function migrationCommand(mapping,mode) {
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'creatarsh-mapping-'));
  const file=path.join(dir,'identity-map.json');
  try {
    fs.writeFileSync(file,JSON.stringify(mapping),{mode:0o600});
    const output=execFileSync(process.execPath,[require.resolve('../server/identity/migrate'),file,mode],
      {encoding:'utf8',timeout:20000,env:{MONGODB_URI:process.env.MONGODB_URI},stdio:['ignore','pipe','pipe']});
    return JSON.parse(output);
  } finally {fs.rmSync(dir,{recursive:true,force:true});}
}

async function run(base,messages,mongoose) {
  const {Identity,IdentitySession,IdentityProof,IdentityAudit,Manager,Customer,WorkspaceInvite}=mongoose.models;
  const password=randomBytes(20).toString('hex');
  const mail=(email,type)=>messages.findLast(m=>m.email===email && m.type===type).token;
  function client() {
    let cookie='',csrf='';
    async function call(method,path,body,expected=200,headers={}) {
      const options={method,headers:{cookie,origin:base,'content-type':'application/json','x-csrf-token':csrf,...headers}};
      if (method!=='GET') options.body=JSON.stringify(body||{});
      const res=await fetch(base+'/api/v1'+path,options);
      const data=res.status===204?{}:await res.json();
      if (res.status!==expected) {
        console.error(method,path,expected,res.status,data.error?.code);
        throw Error('Wrong status');
      }
      const set=res.headers.get('set-cookie');
      if (set) {
        assert.ok(set.includes('HttpOnly') && set.includes('SameSite=Lax'));
        cookie=set.split(';')[0];
      }
      if (data.csrf) csrf=data.csrf;
      return data;
    }
    return {call,get:(p,status)=>call('GET',p,null,status),post:(p,b,status,headers)=>call('POST',p,b,status,headers),
      select:(businessId,status)=>call('POST','/workspaces/switch',{businessId},status),
      key:()=>cookie, header:()=>csrf};
  }
  async function register(name) {
    const email=name+'@example.invalid';
    const c=client();
    await c.get('/session');
    await c.post('/auth/register',{email},204);
    const token=mail(email,'verify');
    assert.ok(await IdentityProof.exists({digest:digest(token)}));
    if (name==='avery') await c.post('/auth/login',{email,password},401);
    await c.post('/auth/verify',{name,token,password},204);
    if (name==='avery') await c.post('/auth/verify',{name,token,password},400);
    const old=c.key();
    await c.post('/auth/login',{email,password});
    assert.ok(c.key()!==old);
    c.email=email;
    return c;
  }

  const anon=client();
  await anon.get('/session');
  await anon.get('/personal/notes',401);
  await anon.post('/auth/register',{email:'none@example.invalid'},403,{'x-csrf-token':''});
  await anon.post('/auth/register',{email:'none@example.invalid'},403,{origin:'https://evil.invalid'});
  await anon.post('/auth/register',{email:'offline@example.invalid'},503);
  assert.equal(await IdentityProof.countDocuments({email:'offline@example.invalid'}),0);
  await anon.post('/auth/register',{email:'expire@example.invalid'},204);
  await IdentityProof.updateOne({email:'expire@example.invalid'},{$set:{expiresAt:new Date(0)}});
  await anon.post('/auth/verify',{token:mail('expire@example.invalid','verify'),name:'Expire',password},400);
  const a=await register('avery'), b=await register('blair'), c=await register('casey');
  console.log('PASS verification, replay, expiry, delivery failure, CSRF, rotating sessions');
  const info=await a.get('/session');
  await a.call('GET','/session',null,403,{'sec-fetch-site':'cross-site'});
  await a.post('/businesses',{name:'Forgery'},403,{'x-csrf-token':anon.header()});
  await a.post('/businesses',{name:'Forgery'},403,{origin:'https://creatarsh.in'});
  await a.post('/businesses',{name:'Forgery'},415,{'content-type':'text/plain'});
  const secret=await a.post('/personal/notes',{text:'Private'});
  await b.get('/personal/notes/'+secret._id,404);
  await b.call('PATCH','/personal/notes/'+secret._id,{text:'no'},404);
  await b.get('/personal/export?noteId='+secret._id,404);
  assert.equal((await b.get('/personal/export')).items.length,0);
  await b.call('DELETE','/sessions/'+info.sessionId,{},404);
  await a.post('/businesses',{name:'No',platformRole:'admin'},400);
  const one=await a.post('/businesses',{name:'North Studio'});
  const two=await a.post('/businesses',{name:'South Studio'});
  const three=await b.post('/businesses',{name:'West Studio'});
  const path=x=>'/businesses/'+x.id;
  const north=path(one),south=path(two),west=path(three);
  await a.select(three.id,403);
  await a.select(one.id);
  await a.get('/personal/notes',403);
  const note=await a.post(north+'/notes',{text:'North'});
  const comment=(await a.post(north+'/notes/'+note._id+'/comments',{text:'Child'})).comments[0];
  await a.select(two.id);
  const other=await a.post(south+'/notes',{text:'South'});
  const sub=(await a.post(south+'/notes/'+other._id+'/comments',{text:'Other child'})).comments[0];
  const wrongMember=(await a.get(south+'/members')).members[0].id;
  await a.select(one.id);
  await a.call('DELETE',north+'/members/'+wrongMember,{},404);
  await a.call('PATCH',north+'/members/'+wrongMember,{role:'viewer'},404);
  await a.get(south+'/notes',403);
  await a.get(north+'/notes/'+other._id,404);
  await a.call('PATCH',north+'/notes/'+other._id,{text:'no'},404);
  await a.call('DELETE',north+'/notes/'+other._id,{},404);
  await a.get(north+'/export?noteId='+other._id,404);
  await a.get(north+'/export?businessId='+two.id,400);
  await a.get(north+'/export?noteId[$ne]=bad',400);
  await a.post(north+'/notes',{businessId:two.id,text:'no'},400);
  await a.call('PATCH',north+'/notes/'+note._id+'/comments/'+sub._id,{text:'no'},404);
  await a.call('PATCH',north+'/notes/'+other._id+'/comments/'+sub._id,{text:'no'},404);
  await a.call('PATCH',north+'/notes/'+note._id+'/comments/'+comment._id,{text:'Edited'});
  assert.deepEqual((await a.get(north+'/export')).items.map(n=>n.text),['North']);
  await a.get('/platform/audit',403);
  console.log('PASS personal isolation, altered URLs, foreign IDs, nested edits, export and mass assignment denial');
  await b.select(three.id);
  await b.get(north+'/notes/'+note._id,403);
  await b.get(north+'/export',403);
  await b.get(west+'/export?noteId='+note._id,404);
  await b.call('PATCH',west+'/notes/'+note._id+'/comments/'+comment._id,{text:'no'},404);
  await b.call('DELETE',west+'/notes/'+note._id,{},404);
  const invite=async(role='editor')=>{
    await b.post(west+'/invitations',{email:a.email,role});
    return {token:mail(a.email,'join')};
  };
  await b.post(west+'/invitations',{email:a.email,role:'owner'},400);
  const cancelled=await invite();
  const pending=(await b.get(west+'/members')).invitations[0]._id;
  await a.call('DELETE',north+'/invitations/'+pending,{},404);
  await b.call('DELETE',west+'/invitations/'+pending,{},204);
  await a.post('/invitations/accept',cancelled,400);
  const ticket=await invite();
  await c.post('/invitations/preview',ticket,400);
  await c.post('/invitations/accept',ticket,400);
  assert.equal((await a.post('/invitations/preview',ticket)).name,three.name);
  await a.select(three.id,403);
  await a.post('/invitations/accept',ticket);
  await a.post('/invitations/accept',ticket,400);
  assert.equal((await a.get('/businesses/mine')).businesses.length,3);
  await a.select(three.id);
  await a.post(west+'/notes',{text:'Shared'});
  await a.get(west+'/export',403);
  await a.get(west+'/members',403);
  const team=(await b.get(west+'/members')).members;
  const member=team.find(m=>m.email===a.email).id;
  const owner=team.find(m=>m.email===b.email).id;
  await b.call('DELETE',west+'/members/'+owner,{},409);
  await b.call('PATCH',west+'/members/'+owner,{role:'viewer'},409);
  await b.call('PATCH',west+'/members/'+member,{role:'viewer'},204);
  await a.post(west+'/notes',{text:'No'},403);
  await a.get(west+'/notes');
  await b.call('DELETE',west+'/members/'+member,{},204);
  await a.get(west+'/notes',403);
  await a.post(west+'/notes',{text:'Revoked'},403);
  await a.get(west+'/export',403);
  await a.select(three.id,403);
  await a.post('/invitations/accept',ticket,400);
  const expired=await invite();
  await WorkspaceInvite.updateOne({businessId:three.id},{$set:{expiresAt:new Date(0)}});
  await a.post('/invitations/accept',expired,400);
  const replacement=await invite();
  await a.post('/invitations/accept',replacement);
  const fresh=(await b.get(west+'/members')).members.find(m=>m.email===a.email);
  await b.call('DELETE',west+'/members/'+member,{},404);
  await b.call('PATCH',west+'/members/'+fresh.id,{role:'owner'},204);
  await a.select(three.id);
  const result=await Promise.all([a,b].map(async (u,i)=>{
    const res=await fetch(base+'/api/v1'+west+'/members/'+[fresh.id,owner][i],{
      method:'DELETE',body:'{}',headers:{cookie:u.key(),origin:base,'x-csrf-token':u.header(),'content-type':'application/json'}});
    return res.status;
  }));
  assert.deepEqual(result.sort(),[204,409]);
  assert.equal(await mongoose.models.Membership.countDocuments({businessId:three.id,role:'owner',active:true}),1);
  console.log('PASS two owned workspaces, joining a third, recipient binding, revocation, role changes and concurrent last-owner protection');
  const grant={identityId:(await c.get('/session')).user.id,email:c.email,
    from:'none',to:'admin',changeId:randomBytes(12).toString('hex')};
  assert.equal((await changePlatformRole(grant)).changed,0);
  await c.post('/platform/challenge',{},403);
  await changePlatformRole(grant,true);
  await c.get('/sessions',401);
  await c.post('/auth/login',{email:c.email,password});
  await c.get('/platform/audit',403);
  await c.post('/platform/challenge',{},204);
  const challenge={token:mail(c.email,'elevate')};
  await c.post('/platform/confirm',challenge,204);
  await c.post('/platform/confirm',challenge,400);
  assert.ok((await c.get('/platform/audit')).length);
  await c.select(one.id,403);
  await c.get('/personal/notes/'+secret._id,404);
  await changePlatformRole({...grant,from:'admin',to:'none',changeId:randomBytes(12).toString('hex')},true);
  await c.get('/platform/audit',401);
  await assert.rejects(changePlatformRole(grant,true));
  await c.post('/auth/login',{email:c.email,password});
  await c.post('/auth/logout',{},204);
  await c.get('/sessions',401);
  console.log('PASS independent platform privilege, step-up, no tenant override and logout');

  const extra=client();
  await extra.get('/session');
  await extra.post('/auth/login',{email:a.email,password});
  const second=(await extra.get('/session')).sessionId;
  await a.call('DELETE','/sessions/'+second,{},204);
  await extra.get('/sessions',401);
  await extra.get('/session');
  await extra.post('/auth/login',{email:a.email,password});
  await anon.post('/auth/recover',{email:a.email},204);
  const oldReset=mail(a.email,'recover');
  await IdentityProof.updateOne({email:a.email},{$set:{expiresAt:new Date(0)}});
  await anon.post('/auth/reset',{token:oldReset,password},400);
  await a.get('/sessions');
  await anon.post('/auth/recover',{email:a.email},204);
  const reset={token:mail(a.email,'recover'),password:randomBytes(18).toString('hex')};
  await anon.post('/auth/reset',reset,204);
  await anon.post('/auth/reset',reset,400);
  await a.get('/sessions',401);
  await extra.get('/sessions',401);
  await anon.post('/auth/login',{email:a.email,password},401);
  await anon.post('/auth/login',{email:a.email,password:reset.password});
  assert.equal(await IdentitySession.countDocuments({userId:info.user.id}),1);
  console.log('PASS remote session termination, recovery, replay denial and all-session invalidation');
  await IdentitySession.updateOne({userId:info.user.id},{$set:{idleUntil:new Date(0)}});
  await anon.get('/sessions',401);
  await IdentitySession.updateOne({digest:digest(b.key().split('=')[1])},{$set:{expiresAt:new Date(0)}});
  await b.get('/sessions',401);
  console.log('PASS idle and absolute session expiry');
  const legacy=await Customer.create({name:'Local test',email:'legacy@example.invalid',passwordHash:await require('bcryptjs').hash(password,10)});
  const legacyLogin=()=>fetch(base+'/api/customer/login',{method:'POST',headers:{'Content-Type':'application/json'},
    body:JSON.stringify({email:legacy.email,password})});
  const bearer=(await (await legacyLogin()).json()).token;
  assert.ok(bearer);
  const profile=headers=>fetch(base+'/api/customer/me',{headers});
  assert.equal((await profile({Authorization:'Bearer '+bearer})).status,200);
  const mapped=client();
  await mapped.get('/session');
  await mapped.post('/auth/register',{email:legacy.email},204);
  assert.ok(!messages.some(m=>m.email===legacy.email));
  const manager=await Manager.findOne({username:'demo-manager'});
  const mapping={migrationId:randomBytes(12).toString('hex'),rows:[{name:'Local test',email:legacy.email,
    customerId:String(legacy._id),managerId:String(manager._id),managerUsername:manager.username,identityId:randomBytes(12).toString('hex')}]};
  assert.equal(migrationCommand(mapping,'--dry-run').toCreate,1);
  assert.equal(await Identity.countDocuments({email:legacy.email}),0);
  await assert.rejects(migrate({...mapping,rows:[{...mapping.rows[0],email:a.email}]}));
  assert.equal(migrationCommand(mapping,'--apply').created,1);
  assert.equal((await migrate(mapping,true)).unchanged,1);
  const imported=await Identity.findOne({email:legacy.email}).select('+passwordHash');
  assert.ok(!imported.passwordHash && !imported.verifiedAt && imported.platformRole==='none');
  assert.ok(await IdentityAudit.exists({action:'IDENTITY_MAPPED'}));
  await mapped.post('/auth/recover',{email:legacy.email},204);
  await mapped.post('/auth/reset',{token:mail(legacy.email,'recover'),password},204);
  await mapped.post('/auth/login',{email:legacy.email,password});
  assert.equal((await mapped.get('/session')).user.id,mapping.rows[0].identityId);
  assert.equal((await legacyLogin()).status,401);
  assert.equal((await profile({Authorization:'Bearer '+bearer})).status,401);
  const headers={cookie:mapped.key(),'X-Creatarsh-Identity':'personal'};
  assert.equal((await profile({cookie:mapped.key()})).status,401);
  assert.equal((await (await profile(headers)).json()).customer._id,String(legacy._id));
  assert.equal((await fetch(base+'/api/customer/me',{method:'PUT',body:'{}',headers})).status,401);
  const mappedBiz=await mapped.post('/businesses',{name:'Mapped team'});
  await mapped.select(mappedBiz.id);
  assert.equal((await profile(headers)).status,401);
  for (let i=0;i<5;i++) await mapped.post('/auth/recover',{email:'missing@example.invalid'},204);
  await mapped.post('/auth/recover',{email:'missing@example.invalid'},429);
  console.log('PASS recovery address throttling');
  console.log('PASS mapped enrollment, retired customer tokens and scoped compatibility');
  console.log('PASS explicit migration dry run, conflict, transaction, rerun and no inherited privileges');
}
module.exports={run};
