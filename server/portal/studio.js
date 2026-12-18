'use strict';
const {Page,Revision}=require('./models');
const {ensure,fields}=require('../identity/validation');
const {scoped}=require('./repository');
const {schema,compatible,registry,metrics,kinds,themes}=require('./schema');
const expect=ok=>ensure(ok,409,'STALE_VERSION');
function publicInfo(config,modules) {
  const {slug,title,summary,theme}=config;
  return {slug,title,summary,theme,modules:modules.filter(m=>m!=='notifications')};
}
async function published(tx,slug) {
  ensure(/^[a-z0-9][a-z0-9-]{1,46}[a-z0-9]$/.test(slug),404,'NOT_FOUND');
  const page=await Page.findOne({slug}).select('businessId').session(tx).lean();
  ensure(page,404,'NOT_FOUND');
  const repo=await scoped({tx},page.businessId,false);
  ensure(repo.config?.slug===slug,404,'NOT_FOUND');
  return publicInfo(repo.config,repo.modules);
}
async function overview(repo) {
  const history=await Revision.find(repo.filter).sort({version:-1}).select('version base publishedAt source').session(repo.tx).lean();
  return {history,live:repo.page?.live||0,counter:repo.page?.counter||0,config:repo.config,
    registry,enabled:repo.enabled,metrics,kinds,themes,writable:repo.access.write};
}
async function change(repo,op,body) {
  const {tx,filter,user,enabled}=repo;
  fields(body,op==='draft'?['config','counter','base']:op==='preview'?['version']:['version','base']);
  let page=repo.page;
  const live=page?.live||0;
  if(op!=='preview') expect(body.base===live);
  if(op==='draft') {
    ensure((page?.counter||0)<1000,429,'REVISION_LIMIT');
    const config=schema(body.config);
    compatible(config,enabled);
    expect(body.counter===(page?.counter||0));
    ensure(!page?.slug||config.slug===page.slug,409,'SLUG_LOCKED');
    if(!page) page=await repo.insert(Page,{live:0,counter:0});
    const version=++page.counter;
    const revision=await repo.insert(Revision,{version,base:live,config,author:user._id});
    await page.save(repo.session);
    await repo.log('DRAFT',revision._id);
    return {version};
  }
  ensure(Number.isSafeInteger(body.version)&&body.version>0);
  const selected=await Revision.findOne({...filter,version:body.version}).session(tx);
  ensure(selected&&page,404,'NOT_FOUND');
  const config=schema(selected.config);
  if(op==='preview') {
    await repo.log('PREVIEW',selected._id);
    return {config,version:selected.version,page:publicInfo(config,config.modules)};
  }
  compatible(config,enabled);
  ensure(!page.slug||config.slug===page.slug,409,'SLUG_LOCKED');
  if(!page.slug) ensure(!await Page.exists({slug:config.slug}).session(tx),409,'SLUG_TAKEN');
  let next;
  if(op==='rollback') {
    expect(selected.publishedAt&&selected.version!==live);
    next=await repo.insert(Revision,{config,version:++page.counter,base:live,source:selected.version,author:user._id});
  } else {
    expect(op==='publish'&&!selected.publishedAt&&selected.base===live&&selected.version===page.counter);
    next=selected;
  }
  next.publishedAt=new Date();
  next.publisher=user._id;
  await next.save(repo.session);
  page.live=next.version;
  page.slug=config.slug;
  await page.save(repo.session);
  await repo.log(op.toUpperCase(),next._id);
  return {live:page.live,slug:page.slug};
}
module.exports={published,overview,change,publicInfo};
