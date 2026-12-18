'use strict';
const path = require('node:path');
const express = require('express');
const {createRateLimiter} = require('../middleware/rateLimit');
const {atomic,prepare,Invite,audit} = require('./models');
const {Fault,ensure,fields,id,random,digest} = require('./validation');
const {cookies,authenticate,overview} = require('./sessions');
const accounts = require('./accounts');
const workspaces = require('./workspaces');
const {tenant,personal} = require('./context');
const {notes} = require('./notes');
const {createMailer} = require('./mail');

function install(app, config, connection, directory) {
  const cookie = cookies(config);
  const mail = createMailer(config);
  const prefix='/api/v1';
  const store=config.storefrontEnabled?require('../storefront/routes'):null;
  const annual=config.annualEnabled?require('../annual/routes'):null;
  const operations=config.operationsEnabled?require('../operations/routes'):null;
  const portal=config.portalEnabled?require('../portal/routes'):null;
  let ready=false;
  connection.once('connected',()=>{
    prepare().then(()=>annual && require('../annual/models').prepare())
      .then(()=>operations && require('../operations/models').prepare())
      .then(()=>portal && require('../portal/models').prepare())
      .then(()=>store?.prepare(config,connection,app.locals.monitor)).then(()=>{ready=true;}).catch(()=>app.locals.monitor.alert('setup_failed',{area:'identity'}));
  });
  const enabled=()=>ready && connection.readyState===1;
  app.get(['/workspace','/login','/register','/account','/forgot-password','/reset-password','/verify-email'],(req,res)=>{
    res.set({'Cache-Control':'no-store','Referrer-Policy':'no-referrer',
      'Content-Security-Policy':"default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self'; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'"});
    res.sendFile(path.join(directory,'workspace.html'));
  });
  const authLimit=createRateLimiter({windowMs:15*60000,max:12,keyGenerator:req=>req.ip+'|'+req.route.path});
  const addressLimit=max=>createRateLimiter({windowMs:15*60000,max,
    keyGenerator:req=>req.route.path+'|'+digest(typeof req.body?.email==='string'?req.body.email.trim().toLowerCase():'')});
  const mailLimit=addressLimit(5);
  annual?.webhook(app,enabled);
  app.use(prefix,createRateLimiter({max:300}));
  if(operations) app.use('/api/v1/businesses/:businessId/operations/:batch(validate|import)',express.json({limit:'96kb'}));
  if (store) app.use('/api/v1/cms/revisions',createRateLimiter({max:100}),express.json({limit:'172kb'}));
  app.use(prefix,express.json({limit:'16kb'}),(req,res,next)=>{
    try {
      ensure(enabled(),503,'IDENTITY_UNAVAILABLE');
      cookie.protect(req,res,next);
    } catch(e) { failure(e,res); }
  });
  function failure(e,res) {
    const error=e instanceof Fault ? e : e.code===11000 ? new Fault(409,'CONFLICT') : new Fault(503,'SERVICE_UNAVAILABLE');
    res.status(error.status).json({error:{code:error.message}});
  }
  function route(method,url,gate,fn,limits=[]) {
    const handle=async (req,res)=>{
      try {
        if (method==='delete'||url==='/platform/challenge') fields(req.body,[]);
        else if (method!=='get') fields(req.body,Object.keys(req.body || {}));
        const value=await fn(req,res);
        if (value===undefined) return res.status(204).end();
        res.json(value);
      } catch (e) { failure(e,res); }
    };
    handle.gate=gate;
    app[method](prefix+url,...limits,handle);
  }
  function secure(method,url,gate,fn,after,limits) {
    route(method,url,gate,async(req,res)=>{
      const result=await atomic(async tx=>fn(await authenticate(req,tx),req));
      return after ? after(result,res) : result;
    },limits);
  }
  route('get','/session','optional session',async (req,res)=>{
    const info=await atomic(async tx=>{
      const ctx=await authenticate(req,tx,true);
      return ctx ? overview(ctx) : null;
    });
    if (info) return {...info,portal:Boolean(portal),operations:Boolean(operations),annual:Boolean(annual),storefront:Boolean(store),csrf:cookie.csrf(req.sessionKey)};
    return {user:null,csrf:cookie.set(res,random())};
  });
  for (const [action,purpose] of [['register','verify'],['recover','recover']]) {
    route('post','/auth/'+action,'CSRF + throttle',req=>accounts.requestLink(req.body,purpose,mail),[authLimit,mailLimit]);
  }
  for (const [action,purpose] of [['verify','verify'],['reset','recover']]) {
    route('post','/auth/'+action,'CSRF + one-time link',req=>accounts.complete(req.body,purpose),[authLimit]);
  }
  route('post','/auth/login','CSRF + credentials',async(req,res)=>{
    const key=await accounts.login(req);
    return {csrf:cookie.set(res,key)};
  },[authLimit,addressLimit(10)]);
  const clear=(ended,res)=>{if (ended) cookie.clear(res);};
  secure('post','/auth/logout','session',(ctx,req)=>{
    fields(req.body,[]);
    return accounts.end(ctx);
  },clear);
  secure('get','/sessions','session',accounts.list);
  secure('delete','/sessions/:id','session',(ctx,req)=>accounts.end(ctx,id(req.params.id)),clear);
  secure('post','/workspaces/switch','session + membership',(ctx,req)=>workspaces.select(ctx,req.body));
  secure('get','/businesses/mine','session',async ctx=>({businesses:(await overview(ctx)).businesses}));
  secure('post','/businesses','session',(ctx,req)=>workspaces.create(ctx,req.body));
  secure('post','/invitations/preview','session + recipient',(ctx,req)=>workspaces.preview(ctx,req.body),null,[authLimit]);
  secure('post','/invitations/accept','session + recipient',(ctx,req)=>workspaces.accept(ctx,req.body),null,[authLimit]);
  function business(method,suffix,action,fn,after,limits) {
    secure(method,'/businesses/:businessId'+suffix,'member · '+action,async(ctx,req)=>
      fn(await tenant(ctx,req.params.businessId,action),req),after,limits);
  }
  business('get','/members','team',workspaces.team);
  business('post','/invitations','team',(ctx,req)=>workspaces.invite(ctx,req.body),async invite=>{
    try { await mail(invite.address,'join',invite.raw); }
    catch (e) {
      await atomic(async tx=>{
        await Invite.deleteOne({businessId:invite.businessId,_id:invite.inviteId,digest:digest(invite.raw)},{session:tx});
        await audit(tx,'INVITATION_DELIVERY_FAILED',undefined,{businessId:invite.businessId,targetId:invite.inviteId});
      });
      throw e;
    }
    return {id:invite.inviteId};
  },[authLimit,mailLimit]);
  business('delete','/invitations/:id','team',(ctx,req)=>workspaces.cancel(ctx,req.params.id));
  business('patch','/members/:id','team',(ctx,req)=>workspaces.change(ctx,req.params.id,req.body));
  business('delete','/members/:id','team',(ctx,req)=>workspaces.change(ctx,req.params.id,null));
  business('get','/audit','audit',workspaces.events);
  function records(method,suffix,action,fn) {
    business(method,suffix,action,(ctx,req)=>fn(notes(ctx),req));
    secure(method,'/personal'+suffix,'personal owner',(ctx,req)=>fn(notes(personal(ctx)),req));
  }
  records('get','/notes','read',(repo,req)=>repo.list(req.query));
  records('post','/notes','write',(repo,req)=>repo.create(req.body));
  records('get','/notes/:id','read',(repo,req)=>repo.find(req.params.id));
  records('patch','/notes/:id','write',(repo,req)=>repo.update(req.params.id,req.body));
  records('delete','/notes/:id','write',(repo,req)=>repo.remove(req.params.id));
  records('post','/notes/:id/comments','write',(repo,req)=>repo.comment(req.params.id,req.body));
  records('patch','/notes/:id/comments/:commentId','write',(repo,req)=>repo.update(req.params.id,req.body,req.params.commentId));
  records('get','/export','export',(repo,req)=>repo.exportNotes(req.query));
  secure('post','/platform/challenge','platform access',ctx=>accounts.challenge(ctx,Boolean(store)),
    challenge=>mail(challenge.to,'elevate',challenge.raw),[authLimit]);
  secure('post','/platform/confirm','platform access + email',(ctx,req)=>accounts.confirm(ctx,req.body,Boolean(store)),null,[authLimit]);
  secure('get','/platform/audit','platform admin + step-up',accounts.platformEvents);
  require('../care/routes').install(secure,app,config);
  annual?.install(secure);
  operations?.install(secure);
  portal?.install({app,enabled,secure,mail});
  if (store) store.install({app,config,cookie,enabled,secure,route,directory});
  return enabled;
}
module.exports={install};
