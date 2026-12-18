'use strict';
const {Deal,Quote,Document,Project,Delivery}=require('./models');
const {atomic,audit}=require('../identity/models');
const {fields,ensure,id,text,same}=require('../identity/validation');
const gateway=require('./gateway');
const plans=Object.freeze({starter:3,team:25});
const day=86400000;
const policy='TEST ONLY. Annual term starts at owner-approved launch. No development fee within agreed scope. Renewal preference never authorizes a charge. Seven days read-only grace, then 30 days export only. Verified refunds suspend access pending review. No automatic deletion.';
const valid=(ok,code='INVALID_STAGE')=>ensure(ok,409,code);
const log=(tx,d,action,user)=>audit(tx,'ANNUAL_'+action,user,{businessId:d.businessId,targetId:action==='ACCEPT'||action==='QUOTE'?d.quoteId:d._id});
async function load(businessId,tx) {
  return Deal.findOne({businessId}).session(tx);
}
async function quote(d,tx) {
  return ensure(await Quote.findOne({businessId:d.businessId,_id:d.quoteId,version:d.version}).session(tx).lean(),409,'QUOTE_MISSING');
}
function entitlement(d,q,now=Date.now()) {
  const blocked={state:'locked',read:false,write:false,export:false,limit:0};
  if (!d || !q || !same(d.quoteId,q._id)||!same(d.businessId,q.businessId)||!d.paymentId||
    d.stage!=='launched'||d.refundPaise||!d.start||!d.end||now<+d.start) return blocked;
  const past=now-Number(d.end);
  if(past>=37*day) return {...blocked,state:'expired'};
  return {state:past<0?'active':past<7*day?'grace':'export',read:past<7*day,write:past<0,export:true,limit:q.limit};
}
async function overview(businessId,tx) {
  const deal=await load(businessId,tx);
  const quotes=await Quote.find({businessId}).sort({version:-1}).session(tx).lean();
  const documents=await Document.find({businessId}).session(tx).lean();
  return {mode:'test',plans,policy,deal,quotes,documents,access:entitlement(deal,quotes[0])};
}
async function change(ctx,businessId,op,body,admin) {
  const {tx,user}=ctx;
  let d=await load(businessId,tx);
  if(admin) {
    ensure(d,404,'NOT_FOUND');
    if(op==='quote') {
      fields(body,['scope','terms','paise','version']);
      const stale=d.stage==='accepted' && +(await quote(d,tx)).validUntil<=Date.now()+20*60000;
      valid((stale||['lead','quoted','expired_checkout'].includes(d.stage))&&body.version===d.version,'STALE_QUOTE');
      if(stale||d.stage==='expired_checkout') {
        d.acceptedAt=d.acceptedBy=d.linkId=d.url=d.checkoutUntil=undefined;
      }
      ensure(Number.isSafeInteger(body.paise)&&body.paise>=100&&body.paise<=100000000);
      const q=await new Quote({businessId,issuer:user._id,version:d.version+1,scope:text(body.scope,1500),
        terms:text(body.terms,1500),policy,paise:body.paise,plan:d.plan,limit:plans[d.plan],
        validUntil:new Date(Date.now()+14*day)}).save({session:tx});
      d.version=q.version;
      d.quoteId=q._id;
      d.stage='quoted';
    } else {
      fields(body,[]);
      ensure(['implement','ready'].includes(op));
      valid(d.paymentId && !d.refundPaise && d.stage===(op==='implement'?'verified':'implementing'));
      d.stage=op==='implement'?'implementing':'ready';
      if(op==='ready') d.readyBy=user._id;
    }
  } else if(op==='request') {
    fields(body,['requirements','plan']);
    valid(!d,'ALREADY_REQUESTED');
    ensure(typeof body.plan==='string' && Object.hasOwn(plans,body.plan));
    d=new Deal({businessId,stage:'lead',requirements:text(body.requirements,1500),plan:body.plan,
      requester:user._id,version:0,renewal:false,refundPaise:0,revision:0});
  } else {
    ensure(d,404,'NOT_FOUND');
    if(op==='accept') {
      fields(body,['quoteId','agree']);
      ensure(body.agree===true);
      valid(d.stage==='quoted'&&same(d.quoteId,id(body.quoteId)),'STALE_QUOTE');
      const q=await quote(d,tx);
      valid(q.validUntil>Date.now(),'QUOTE_EXPIRED');
      d.acceptedBy=user._id;
      d.acceptedAt=new Date();
      d.stage='accepted';
    } else if(op==='launch') {
      fields(body,['approve']);
      ensure(body.approve===true);
      valid(d.stage==='ready' && d.paymentId && !d.refundPaise && d.readyBy);
      d.start=new Date();
      const end=new Date(d.start);
      end.setUTCFullYear(end.getUTCFullYear()+1);
      if(end.getUTCMonth()!==d.start.getUTCMonth()) end.setUTCDate(0);
      d.end=end;
      d.stage='launched';
      d.launchedBy=user._id;
    } else {
      ensure(op==='renewal');
      fields(body,['enabled']);
      ensure(typeof body.enabled==='boolean');
      valid(d.stage==='launched' && (!body.enabled || d.end>Date.now()));
      d.renewal=body.enabled;
    }
  }
  d.revision++;
  await d.save({session:tx});
  await log(tx,d,op.toUpperCase(),user._id);
  return {stage:d.stage,version:d.version};
}
async function projects(ctx,op,body) {
  const {tx,business,user}=ctx;
  const businessId=business._id;
  const d=op==='read'?await load(businessId,tx):await Deal.findOneAndUpdate({businessId},{$inc:{revision:1}},{session:tx});
  const access=entitlement(d,d?.quoteId?await quote(d,tx):null);
  ensure(access[op]===true,403,'NO_ENTITLEMENT');
  if(op==='write') {
    fields(body,['name']);
    valid(await Project.countDocuments({businessId}).session(tx)<access.limit,'PLAN_LIMIT');
    const project=await new Project({businessId,name:text(body.name),author:user._id}).save({session:tx});
    await log(tx,d,'PROJECT_CREATED',user._id);
    return project;
  }
  fields(body,[]);
  if(op==='export') await log(tx,d,'EXPORTED',user._id);
  return Project.find({businessId}).session(tx).lean();
}
async function reserve(ctx,businessId,body) {
  fields(body,['quoteId']);
  const d=await load(businessId,ctx.tx);
  valid(d && same(d.quoteId,id(body.quoteId)) && d.acceptedAt && ['accepted','checkout'].includes(d.stage));
  const q=await quote(d,ctx.tx);
  if(!d.checkoutUntil) {
    valid(+q.validUntil>Date.now()+20*60000,'QUOTE_EXPIRED');
    d.checkoutUntil=new Date(Math.min(+q.validUntil,Date.now()+day));
    d.stage='checkout';
    await d.save({session:ctx.tx});
    await log(ctx.tx,d,'CHECKOUT_RESERVED',ctx.user._id);
  }
  valid(d.checkoutUntil>Date.now(),'CHECKOUT_EXPIRED');
  return {d,q};
}
async function checkout({d,q},authorize) {
  const link=d.linkId?{linkId:d.linkId,url:d.url}:await gateway.create(d,q);
  return atomic(async tx=>{
    const ctx=await authorize(tx);
    const current=await load(d.businessId,tx);
    valid(current.stage==='checkout' && same(current.quoteId,q._id) && current.checkoutUntil>Date.now());
    valid(!current.linkId||current.linkId===link.linkId);
    if(!current.linkId) {
      Object.assign(current,link);
      await current.save({session:tx});
      await log(tx,current,'CHECKOUT_CREATED',ctx.user._id);
    }
    return {...link,mode:'test',paise:q.paise,currency:'INR'};
  });
}
async function reconcile(businessId,hash,authorize,refundEvent=false) {
  const d=await load(businessId,null);
  ensure(d?.linkId,409,'NO_CHECKOUT');
  if(hash && await Delivery.exists({businessId,hash})) return {duplicate:true};
  const q=await quote(d,null);
  const payment=await gateway.verify(d,q);
  if(!payment || (refundEvent && !payment.refund)) return {verified:false,stage:d.stage};
  return atomic(async tx=>{
    const ctx=authorize?await authorize(tx):null;
    const current=await Deal.findOneAndUpdate({businessId},{$inc:{revision:1}},{returnDocument:'after',session:tx});
    valid(current.linkId===d.linkId && same(current.quoteId,q._id));
    if(payment.expired) {
      valid(!current.paymentId);
      current.stage='expired_checkout';
      await current.save({session:tx});
      await log(tx,current,'CHECKOUT_EXPIRED',ctx?.user._id);
      return {verified:false,stage:current.stage};
    }
    if(hash && await Delivery.exists({businessId,hash}).session(tx)) return {duplicate:true};
    if(hash) await new Delivery({businessId,hash}).save({session:tx});
    const receipt=async(kind,paise,ref)=>new Document({businessId,kind,reference:kind+'-'+q._id+ref,
      quoteId:q._id,paymentId:payment.id,currency:'INR',paise,scope:q.scope,plan:q.plan,
      mode:'TEST',issuedAt:new Date()}).save({session:tx});
    if(!current.paymentId) {
      valid(current.stage==='checkout'&&current.acceptedBy);
      current.paymentId=payment.id;
      current.paidAt=payment.paidAt;
      current.stage='verified';
      await receipt('invoice',q.paise,'');
      await receipt('receipt',q.paise,'');
      await log(tx,current,'VERIFIED',ctx?.user._id);
    }
    valid(current.paymentId===payment.id);
    if(payment.refund>current.refundPaise) {
      await receipt('credit',payment.refund-current.refundPaise,'-'+payment.refund);
      current.stage='refund_hold';
      current.renewal=false;
      current.refundPaise=payment.refund;
      await log(tx,current,'REFUND_HOLD',ctx?.user._id);
    }

    await current.save({session:tx});
    if(ctx) await log(tx,current,'RECONCILED',ctx.user._id);
    return {verified:true,stage:current.stage};
  });
}
module.exports={overview,change,projects,reserve,checkout,reconcile,entitlement};
