'use strict';
const express=require('express');
const {authenticate}=require('../identity/sessions');
const {tenant}=require('../identity/context');
const {Business,atomic,audit}=require('../identity/models');
const {ensure,fields,id,Fault}=require('../identity/validation');
const {createRateLimiter}=require('../middleware/rateLimit');
const {Deal}=require('./models');
const gateway=require('./gateway');
const service=require('./service');

function webhook(app,enabled) {
  app.post('/api/v1/webhooks/annual',createRateLimiter({max:240}),
    express.raw({type:'application/json',limit:'128kb',inflate:false}),async(req,res)=>{
      try {
        ensure(enabled(),503,'UNAVAILABLE');
        const {data,hash}=gateway.event(req.body,req.get('x-razorpay-signature')||'');
        let businessId;
        if(data?.event==='payment_link.paid') {
          const link=data.payload?.payment_link?.entity;
          businessId=id(link?.notes?.businessId);
          ensure(typeof link.id==='string' && typeof link.reference_id==='string');
          ensure(await Deal.exists({businessId,linkId:link.id,quoteId:id(link.reference_id)}),409,'NOT_BOUND');
        } else if(['refund.processed','payment.refunded'].includes(data?.event)) {
          const paymentId=data.payload?.refund?.entity?.payment_id||data.payload?.payment?.entity?.id;
          ensure(typeof paymentId==='string'&&/^pay_[a-zA-Z0-9]+$/.test(paymentId));
          // Signed provider identifier is unique globally. Resolve only the routing key.
          const route=await Deal.findOne({paymentId}).select('businessId').lean();
          ensure(route,409,'NOT_BOUND');
          businessId=route.businessId;
        } else return res.status(204).end();
        const result=await service.reconcile(businessId,hash,null,data.event!=='payment_link.paid');
        ensure(result.verified||result.duplicate,503,'NOT_SETTLED');
        res.status(204).end();
      } catch(e) {res.status(e instanceof Fault?e.status:503).json({error:{code:'EVENT_NOT_APPLIED'}});}
    });
}
function install(secure) {
  const owner='/businesses/:businessId/annual';
  const platform='/platform/businesses/:businessId/annual';
  async function authorize(ctx,req,admin) {
    const bid=id(req.params.businessId);
    if(admin) {
      ensure(ctx.user.platformRole==='admin' && ctx.session.elevatedUntil>Date.now(),403,'PLATFORM_STEP_UP');
      ensure(await Business.exists({_id:bid}).session(ctx.tx),404,'NOT_FOUND');
    } else await tenant(ctx,bid,'team');
    return bid;
  }
  for(const admin of [false,true]) {
    const root=admin?platform:owner;
    const gate=admin?'platform admin + step-up':'selected owner';
    secure('get',root,gate,async(ctx,req)=>{
      fields(req.query,[]);
      const bid=await authorize(ctx,req,admin);
      if(admin) await audit(ctx.tx,'ANNUAL_ADMIN_VIEW',ctx.user._id,{businessId:bid});
      return service.overview(bid,ctx.tx);
    });
    for(const op of admin?['quote','implement','ready']:['request','accept','launch','renewal']) {
      secure('post',root+'/'+op,gate,async(ctx,req)=>
        service.change(ctx,await authorize(ctx,req,admin),op,req.body,admin));
    }
    function recheck(req) {
      return async tx=>{
        const ctx=await authenticate(req,tx);
        await authorize(ctx,req,admin);
        return ctx;
      };
    }
    const throttle=createRateLimiter({max:30});
    secure('post',root+'/reconcile',gate,async(ctx,req)=>{
      fields(req.body,[]);
      return {bid:await authorize(ctx,req,admin),check:recheck(req)};
    },({bid,check})=>service.reconcile(bid,null,check),[throttle]);
    if(!admin) secure('post',root+'/checkout',gate,async(ctx,req)=>({
      reservation:await service.reserve(ctx,await authorize(ctx,req,false),req.body),check:recheck(req)
    }),({reservation,check})=>service.checkout(reservation,check),[throttle]);
  }
  for(const [method,op] of [['get','read'],['post','write'],['get','export']]) {
    secure(method,owner+'/projects'+(op==='export'?'/export':''),'membership + annual '+op,
      async(ctx,req)=>service.projects(await tenant(ctx,req.params.businessId,op),op,method==='post'?req.body:req.query));
  }
}
module.exports={webhook,install};
