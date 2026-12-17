'use strict';
const express=require('express');
const path=require('node:path');
const {atomic}=require('../identity/models');
const {authenticate}=require('../identity/sessions');
const {Fault,fields,ensure}=require('../identity/validation');
const {createRateLimiter}=require('../middleware/rateLimit');
const {pathsFor,prefixes,listings,pathFor}=require('./schema');
const service=require('./service');
const repo=require('./repository');
const media=require('./media');
const {render,layout,canonical}=require('./views');

async function prepare(config,connection) {
  await repo.prepare(config);
  let running=false;
  async function tick() {
    if (running || connection.readyState!==1) return;
    running=true;
    try {await service.publishDue(config);}
    catch {console.error('Storefront scheduler failed. Check the revision queue.');}
    finally {running=false;}
  }
  await tick();
  const timer=setInterval(tick,15000);
  timer.unref();
  connection.once('close',()=>clearInterval(timer));
}
function install({app,config,cookie,enabled,secure,route,directory}) {
  const gate='CMS editor';
  app.use('/api/public/leads',createRateLimiter({max:20}));
  app.use('/api/public/leads',express.json({limit:'16kb'}),(req,res,next)=>{
    if (req.method!=='POST') return next();
    const body=req.body;
    if (req.headers.origin!==config.identityOrigin || !req.is('application/json')) {
      return res.status(403).json({message:'Use the contact form on this site.'});
    }
    if (!body || ['name','email','requirements'].some(k=>typeof body[k]!=='string' || !body[k].trim()) ||
      body.name.length>80 || body.email.length>254 || body.requirements.length>1500 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(body.email) ||
      Object.values(body).some(v=>typeof v!=='string' || /[<>]/.test(v))) {
      return res.status(400).json({message:'Check the contact form fields.'});
    }
    next();
  });
  function cms(method,url,fn,access=gate) {
    secure(method,'/cms'+url,access,(ctx,req)=>{
      service.requireEditor(ctx);
      return fn(ctx,req);
    });
  }
  cms('get','', (ctx,req)=>service.overview(ctx,req.query));
  cms('get','/revisions/:number',(ctx,req)=>service.read(ctx,req.params.number));
  cms('post','/revisions',(ctx,req)=>service.draft(ctx,req.body,config));
  cms('post','/revisions/:number/:operation',(ctx,req)=>service.action(ctx,req.params,req.body,config),'CMS action + step-up where required');
  route('get','/storefront','published only',async req=>{
    fields(req.query,[]);
    const {site,number}=await repo.current();
    const result={version:number};
    for (const [key,items] of Object.entries(site)) {
      if (!Object.hasOwn(prefixes,key)) continue;
      result[key]=items.map(item=>({title:item.title,summary:item.summary,path:pathFor(key,item),
        ...(key==='plans'?{price:item.price,paise:item.paise}:{} )}));
    }
    return result;
  });
  function page(paths,fn,access='published only') {
    const handle=async(req,res,next)=>{
      res.set({'Cache-Control':'private, no-store','Referrer-Policy':'no-referrer',
        'Content-Security-Policy':"default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'"});
      try {
        ensure(enabled(),503,'UNAVAILABLE');
        await fn(req,res);
      } catch(e) {
        if (res.headersSent) return next(e);
        const status=e instanceof Fault?e.status:503;
        if (status===401 && req.path==='/admin') return res.redirect(303,'/login');
        const message=status===404?'Page not found':status===403||status===401?'Access required':
          status===400?'Check your request':'Temporarily unavailable';
        res.status(status).send(layout(message,'',null,`<main class="shell intro" id="main"><h1>${message}</h1><a class="button" href="/">Return home</a></main>`));
      }
    };
    handle.gate=access;
    app.get(paths,handle);
  }
  async function editor(req,res,fn) {
    cookie.protect(req,res,()=>{});
    res.set('X-Robots-Tag','noindex, nofollow');
    return atomic(async tx=>{
      const ctx=await authenticate(req,tx);
      service.requireEditor(ctx);
      return fn(ctx);
    });
  }
  app.use('/admin',createRateLimiter({max:200}));
  page('/admin',async(req,res)=>{
    await editor(req,res,()=>true);
    res.sendFile(path.join(directory,'content-admin.html'));
  },gate);
  page('/admin/preview/:number',async(req,res)=>{
    fields(req.query,['path','q']);
    const doc=await editor(req,res,ctx=>service.read(ctx,req.params.number));
    const preview=req.query.path??'/';
    ensure(pathsFor(doc.site).includes(preview),404,'NOT_FOUND');
    res.send(render(doc.site,preview,req.query.q,doc.number));
  },gate);
  page('/admin/preview/:number/media/:slug',async(req,res)=>{
    const doc=await editor(req,res,ctx=>service.read(ctx,req.params.number));
    await media.send(res,doc.site,req.params.slug,config,directory);
  },gate);
  app.use('/media',createRateLimiter({max:300}));
  page('/media/:slug',async(req,res)=>{
    const {site}=await repo.current();
    await media.send(res,site,req.params.slug,config,directory);
  });
  page('/dashboard',async(req,res)=>res.sendFile(path.join(directory,'workspace.html')),'session UI');
  page('/sitemap.xml',async(req,res)=>{
    const {site}=await repo.current();
    const urls=pathsFor(site).filter(p=>p!=='/search').map(p=>'<url><loc>'+canonical+p+'</loc></url>');
    res.type('xml').send('<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+urls.join('')+'</urlset>');
  });
  // Serve only the working, installed Resume Studio files. CMS data cannot add scripts.
  app.use('/tools/resume',(req,res,next)=>{
    if (!/^\/(?:index\.html|templates\.html|styles\.css|templates\.css|app\.js|templates(?:-page)?\.js|assets\/creatarsh-logo\.png)?$/.test(req.path))
      return res.sendStatus(404);
    next();
  },express.static(path.join(directory,'tools','resume')));
  const aliases={'/services':'/products','/service':'/products','/packages':'/pricing','/buy':'/pricing',
    '/support':'/contact','/grievance':'/contact','/start-project':'/contact','/about':'/pages/about','/catalogue':'/products'};
  for (const [from,to] of Object.entries(aliases)) app.get(from,(req,res)=>res.redirect(308,to));
  page(['/',...listings.map(k=>'/'+k),'/contact','/search',...Object.values(prefixes).map(k=>'/'+k+'/:slug')],async(req,res)=>{
    const {site}=await repo.current();
    const url=req.path.replace(/\/$/,'')||'/';
    ensure(pathsFor(site).includes(url),404,'NOT_FOUND');
    if (url!==req.path) return res.redirect(308,url);
    res.send(render(site,url,req.query.q));
  });
}
module.exports={prepare,install};
