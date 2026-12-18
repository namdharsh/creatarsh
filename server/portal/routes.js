'use strict';
const {atomic}=require('../identity/models');
const {personal}=require('../identity/context');
const {notes}=require('../identity/notes');
const {fields,Fault}=require('../identity/validation');
const {createRateLimiter}=require('../middleware/rateLimit');
const {administrator,relationship}=require('./repository');
const studio=require('./studio');
const links=require('./relationships');
const service=require('./service');

const escape=s=>s.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function html(info) {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8">
    <meta name="viewport" content="width=device-width,initial-scale=1">
    <title>${escape(info.title)} · Creatarsh</title>
    <link rel="canonical" href="https://creatarsh.in/b/${info.slug}">
    <link rel="stylesheet" href="/css/foundation.css"><link rel="stylesheet" href="/css/portal.css"></head>
    <body class="portal-public"><header class="shell flex"><a class="brand" href="/"><img width="36" height="36"
    src="/assets/creatarsh-logo.png" alt="">CREATARSH</a><a href="/workspace#relationships" class="button light">Sign in</a></header>
    <main class="shell"><section class="portal-hero tone-${info.theme}">
    <span class="kicker">Customer portal</span><h1>${escape(info.title)}</h1><p>${escape(info.summary)}</p>
    <a class="button" href="/workspace#relationships">My businesses →</a></section>
    <section class="portal-info"><div><h2>Available to linked customers</h2><div class="cluster">
    ${info.modules.map(m=>`<span class="portal-tag">${escape(m)}</span>`).join('')}</div></div>
    <p>Open your private invitation and sign in with the verified email address it was sent to. Ask the business for a link if you haven’t received one.</p></section></main></body></html>`;
}
function install({app,enabled,secure,mail}) {
  app.get('/b/:slug',createRateLimiter({max:120}),async(req,res)=>{
    res.set({'Cache-Control':'no-store','Referrer-Policy':'no-referrer',
      'Content-Security-Policy':"default-src 'none'; style-src 'self'; img-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'"});
    if(!enabled()) return res.sendStatus(503);
    try {res.type('html').send(html(await atomic(tx=>studio.published(tx,req.params.slug))));}
    catch(e) {res.sendStatus(e instanceof Fault?404:503);}
  });
  const root='/businesses/:businessId/portal',mine='/personal/relationships',customer=mine+'/:businessId/:linkId';
  const throttle=createRateLimiter({max:24,keyGenerator:req=>req.ip+'|'+req.route.path});
  function add(method,path,gate,fn,after,limits) {
    secure(method,path,gate,async(ctx,req)=>{
      fields(req.query,[]);
      return fn(ctx,req);
    },after,limits);
  }
  for(const platform of [false,true]) {
    const path=(platform?'/platform':'')+root+'/studio';
    const gate=platform?'platform admin + step-up':'selected owner';
    add('get',path,gate,async(ctx,req)=>studio.overview(await administrator(ctx,req,platform)));
    for(const op of ['draft','preview','publish','rollback']) {
      add('post',path+'/'+op,gate,async(ctx,req)=>studio.change(await administrator(ctx,req,platform),op,req.body));
    }
  }
  const owner='selected owner';
  add('get',root,owner,async(ctx,req)=>service.queue(await administrator(ctx,req)));
  add('post',root+'/invite',owner,async(ctx,req)=>links.invite(await administrator(ctx,req),req.body),links.deliver(mail),[throttle]);
  add('post',root+'/revoke',owner,async(ctx,req)=>links.revoke(await administrator(ctx,req),req.body));
  for(const op of ['transition','notify']) {
    add('post',root+'/'+op,owner,async(ctx,req)=>service.decide(await administrator(ctx,req),req.body,op==='notify'));
  }
  for(const op of ['preview','claim']) {
    add('post','/customer-links/'+op,'verified recipient',async(ctx,req)=>links.claim(ctx,req.body,op==='claim'),null,[throttle]);
  }
  add('get',mine,'personal owner',ctx=>links.mine(ctx));
  add('get',customer,'claimed relationship',async(ctx,req)=>service.view(await relationship(ctx,req.params)));
  for(const op of ['requests','consent']) {
    add('post',customer+'/'+op,'claimed relationship',async(ctx,req)=>{
      const repo=await relationship(ctx,req.params,true);
      return op==='requests'?service.submit(repo,req.body):service.consent(repo,req.body);
    },null,[throttle]);
  }
  add('get','/personal/files/:id','personal owner',async(ctx,req)=>{
    const result=await notes(personal(ctx)).exportNotes({noteId:req.params.id});
    return {name:'note-'+result.items[0]._id+'.txt',text:result.items[0].text};
  });
}
module.exports={install};
