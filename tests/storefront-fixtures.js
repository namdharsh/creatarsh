'use strict';
const {randomBytes}=require('node:crypto');
const assert=require('node:assert/strict');
const {changePlatformRole}=require('../server/identity/platform');

async function account(base,messages,name,role) {
  const email=name+'@example.invalid';
  const password=randomBytes(20).toString('hex');
  let cookie='',csrf='';
  async function api(path,body,expected=200,headers={},root='/api/v1') {
    const response=await fetch(base+root+path,{
      method:body?'POST':'GET',headers:{cookie,origin:base,'content-type':'application/json','x-csrf-token':csrf,...headers},
      body:JSON.stringify(body)
    });
    const data=response.status===204?{}:await response.json();
    const statuses=Array.isArray(expected)?expected:[expected];
    if(!statuses.includes(response.status)) console.error(path,expected,response.status,data.error?.code);
    assert.ok(statuses.includes(response.status));
    if(response.headers.get('set-cookie')) cookie=response.headers.get('set-cookie').split(';')[0];
    if(data.csrf) csrf=data.csrf;
    return data;
  }
  const token=type=>messages.findLast(m=>m.email===email&&m.type===type).token;
  await api('/session');
  await api('/auth/register',{email},204);
  await api('/auth/verify',{token:token('verify'),name,password},204);
  await api('/auth/login',{email,password});
  const identityId=(await api('/session')).user.id;
  async function change(from,to) {
    await changePlatformRole({identityId,email,from,to,changeId:randomBytes(12).toString('hex')},true);
  }
  if(role) {
    await change('none',role);
    await api('/auth/login',{email,password});
  }
  async function elevate() {
    await api('/platform/challenge',{},204);
    await api('/platform/confirm',{token:token('elevate')},204);
  }
  const page=path=>fetch(base+path,{headers:{cookie},redirect:'manual'});
  return {email,password,api,token,page,elevate,change,identityId};
}
module.exports={account};
