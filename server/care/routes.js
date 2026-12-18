'use strict';
const {personal,tenant}=require('../identity/context');
const {fields}=require('../identity/validation');
const {audit}=require('../identity/models');
const {createRateLimiter}=require('../middleware/rateLimit');
const {queue,platform}=require('./service');

function install(secure,app,config) {
  const limit=createRateLimiter({max:40});
  for(const business of [false,true]) {
    const root=business?'/businesses/:businessId/care':'/personal/care';
    const gate=business?'selected owner':'personal owner';
    const scoped=async(ctx,req)=>queue(business?await tenant(ctx,req.params.businessId,'team'):personal(ctx));
    secure('get',root,gate,async(ctx,req)=>(await scoped(ctx,req)).list(req.query));
    secure('post',root,gate,async(ctx,req)=>{
      fields(req.query,[]);
      return (await scoped(ctx,req)).create(req.body);
    },null,[limit]);
    secure('get',root+'/export',gate,async(ctx,req)=>{
      const data=await (await scoped(ctx,req)).list(req.query,true);
      const workspace=business?{businessId:req.params.businessId}:{name:ctx.user.name,email:ctx.user.email};
      return {schema:1,exportedAt:new Date(),workspace,...data};
    },(data,res)=>{res.attachment('creatarsh-support.json');return data;},[limit]);
    const admin=business?'/platform'+root:'/platform/care';
    const staff='platform admin + step-up';
    secure('get',admin,staff,(ctx,req)=>queue(ctx,true,req.params.businessId).list(req.query));
    secure('post',admin+'/:id',staff,(ctx,req)=>{
      fields(req.query,[]);
      return queue(ctx,true,req.params.businessId).change(req.params.id,req.body,config.isProduction);
    },null,[limit]);
  }
  secure('get','/platform/reliability','platform admin + step-up',async(ctx,req)=>{
    fields(req.query,[]);
    platform(ctx);
    await audit(ctx.tx,'RELIABILITY_READ',ctx.user._id,{area:'platform'});
    return app.locals.monitor.snapshot();
  });
}
module.exports={install};
