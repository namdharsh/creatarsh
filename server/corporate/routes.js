'use strict';
const {catalogue}=require('./catalogue');
const {render}=require('./views');
const {logger}=require('../lib/logger');
const staticPages=catalogue();

// Read the same published corporate records as /api/public/content. Only public
// fields enter the renderer. Avoid per-visitor cache keys or private data.
function install(app,config,{Site,Service,FAQ,Portfolio},connected) {
  let cached,pending,expires=0,version=0;
  app.use('/api/manager',(req,res,next)=>{
    if(['PUT','POST','DELETE'].includes(req.method)) res.once('finish',()=>{
      if(res.statusCode<300) {version++;expires=0;pending=null;}
    });
    next();
  });
  async function snapshot(){
    if(!connected()){
      // Only a database-free local preview uses built-in pages during a disconnect.
      if(config.mongoUri) throw Error('Public content unavailable');
      return staticPages;
    }
    if(cached&&Date.now()<expires) return cached;
    if(!pending){
      const revision=version;
      const read=(Model,projection)=>Model.find({active:true}).select(projection).sort({order:1,createdAt:-1}).limit(100).maxTimeMS(1500).lean();
      pending=Promise.all([
        Site.findOne({key:'main'}).maxTimeMS(1500).lean(),
        read(Service,'title slug category description features isDigitalTool toolUrl'),
        Service.exists({isDigitalTool:true,slug:'resume-studio'}).maxTimeMS(1500),
        Service.exists({isDigitalTool:{$ne:true}}).maxTimeMS(1500),
        read(FAQ,'question answer'),FAQ.exists({}).maxTimeMS(1500),
        read(Portfolio,'title slug description category projectUrl technologies results')
      ]).then(([site,entries,hasResume,hasService,faqs,hasFAQ,projects])=>{
        const services=entries.filter(x=>!x.isDigitalTool);
        const data=catalogue({site,services:hasService?services:undefined,faqs:hasFAQ?faqs:undefined,projects,
          resume:!hasResume||entries.some(row=>row.isDigitalTool&&/^\/tools\/resume(?:\/(?:index\.html|templates\.html)?)?$/.test(row.toolUrl))});
        if(revision===version) {cached=data;expires=Date.now()+15000;}
        return data;
      }).finally(()=>{if(revision===version) pending=null;});
    }
    return pending;
  }
  async function serve(req,res) {
    const url=req.path.replace(/\/$/,'')||'/';
    if(url!==req.path) return res.redirect(308,url);
    try{
      const data=await snapshot();
      if(url==='/sitemap.xml') {
        const items=data.paths.map(p=>'<url><loc>https://creatarsh.in'+p+'</loc></url>');
        return res.type('xml').send('<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+items.join('')+'</urlset>');
      }
      const found=data.paths.includes(url);
      const topic=typeof req.query.topic==='string'?req.query.topic:'';
      res.status(found?200:404).set('Cache-Control','no-cache').type('html').send(render(data,url,config,topic));
    }catch{
      logger.error('corporate_render_failed',{requestId:req.requestId});
      res.status(503).type('text').send('This page is temporarily unavailable. Please try again.');
    }
  }
  const routes=['/services','/services/:slug','/portfolio','/portfolio/:slug','/ecosystem','/faq'];
  if(!config.storefrontEnabled) routes.push('/','/products','/products/:slug','/about','/contact','/tools','/pricing','/sitemap.xml');
  app.get(routes,serve);
  app.get('/service',(_,res)=>res.redirect(308,'/services'));
  app.get('/service/:slug',(req,res)=>/^[a-z0-9-]+$/.test(req.params.slug)?res.redirect(308,'/services/'+req.params.slug):res.sendStatus(404));
  app.get('/work',(_,res)=>res.redirect(308,'/portfolio'));
  if(!config.storefrontEnabled){
    app.get('/catalogue',(_,res)=>res.redirect(308,'/products'));
    app.get(['/packages','/buy','/packages/:code'],(_,res)=>res.redirect(308,'/pricing'));
    app.get(['/support','/grievance','/start-project'],(_,res)=>res.redirect(308,'/contact'));
  }
}
module.exports={install};
