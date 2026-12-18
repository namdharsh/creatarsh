'use strict';
const assert=require('node:assert/strict');
const crypto=require('node:crypto');
const {account}=require('./storefront-fixtures');
const {loadConfig}=require('../server/config/env');
async function run(base,messages,mongoose) {
  for(const change of [{NODE_ENV:'production'},{ANNUAL_KEY_ID:'invalid'},{ANNUAL_WEBHOOK_SECRET:''}])
    assert.throws(()=>loadConfig({...process.env,...change}));
  const owner=await account(base,messages,'owner');
  const admin=await account(base,messages,'staff','admin');
  const api=owner.api;
  const first=(await api('/businesses',{name:'Studio A'})).id;
  const second=(await api('/businesses',{name:'Studio B'})).id;
  const select=businessId=>api('/workspaces/switch',{businessId});
  const root=id=>'/businesses/'+id+'/annual';
  const a=root(first),b=root(second);
  await admin.api('/platform'+a,undefined,403);
  await admin.elevate();
  await api('/platform'+a,undefined,403);
  await select(first);
  await api(b,undefined,403);
  await api(a+'/projects',undefined,403);
  let unavailable=true;
  const links=[],payments=new Map(),real=global.fetch;
  global.fetch=async(url,options)=>{
    if(url.startsWith(base+'/')) return real(url,options);
    assert.ok(url.startsWith('https://api.razorpay.com/v1/'));
    if(unavailable) throw Error('Offline test provider');
    assert.ok(options.headers.Authorization.startsWith('Basic '));
    const path=new URL(url).pathname;
    if(options.method==='POST') {
      const order=JSON.parse(options.body);
      const link={...order,id:'plink_test'+links.length,short_url:'https://rzp.io/i/test',status:'created'};
      links.push(link);
      return Response.json(link);
    }
    if(path.endsWith('/payment_links')) return Response.json({payment_links:links});
    const key=path.split('/').pop();
    return Response.json(payments.get(key)||links.find(l=>l.id===key));
  };
  function hook(event,valid=true) {
    const body=JSON.stringify(event,null,2);
    const signature=crypto.createHmac('sha256',process.env.ANNUAL_WEBHOOK_SECRET).update(body).digest('hex');
    return real(base+'/api/v1/webhooks/annual',{method:'POST',headers:{'content-type':'application/json',
      'x-razorpay-signature':valid?signature:'0'.repeat(64)},body});
  }
  try {
    for(const [i,path] of [a,b].entries()) {
      await select(i?second:first);
      const staff=(op,body={},status)=>admin.api('/platform'+path+'/'+op,body,status);
      await api(path+'/request',{requirements:'Stock reporting',plan:'starter'});
      const data={scope:'Stock report',terms:'Synthetic test agreement',paise:150000,version:0};
      await staff('quote',data);
      const old=(await api(path)).deal.quoteId;
      await staff('quote',{...data,version:1,paise:165000});
      await api(path+'/accept',{quoteId:old,agree:true},409);
      const {quoteId}= (await api(path)).deal;
      await api(path+'/checkout',{quoteId},409);
      await api(path+'/accept',{quoteId,agree:true});
      await staff('quote',{...data,version:2},409);
      await api(path+'/checkout',{quoteId,amount:1},400);
      if(unavailable) {
        const failed=await api(path+'/checkout',{quoteId},503);
        assert.equal(failed.error.code,'GATEWAY_UNAVAILABLE');
        await staff('implement',{},409);
        unavailable=false;
        console.log('PASS unreachable test gateway fails closed before retry');
      }
      const order=await api(path+'/checkout',{quoteId});
      assert.equal((await api(path+'/checkout',{quoteId})).linkId,order.linkId);
      assert.equal(links.length,i+1);
      const link=links[i];
      assert.equal(link.amount,165000);
      const event={event:'payment_link.paid',payload:{payment_link:{entity:link}}};
      await api(path+'/reconcile',{paid:true},400);
      assert.equal((await hook(event,false)).status,401);
      assert.equal((await hook(event)).status,503);
      await staff('implement',{},409);
      await api(path+'/projects',{name:'early'},403);
      const payment={id:'pay_test'+i,amount:1,currency:'INR',captured:true,status:'captured',
        amount_refunded:0,created_at:Math.floor(Date.now()/1000)};
      payments.set(payment.id,payment);
      Object.assign(link,{status:'paid',amount_paid:link.amount,payments:[{payment_id:payment.id}]});
      await api(path+'/reconcile',{},409);
      payment.amount=link.amount;
      if(i) await staff('reconcile');
      else for(const response of await Promise.all([hook(event),hook(event)])) assert.equal(response.status,204);
      assert.equal((await hook(event)).status,204);
      assert.equal((await hook({...event,event:'payment.failed'})).status,204);
      await api(path+'/reconcile',{});
      const paid=await api(path);
      assert.equal(paid.documents.length,2);
      assert.equal(paid.deal.stage,'verified');
      assert.ok(!paid.deal.start);
      await api(path+'/launch',{approve:true},409);
      await staff('implement');
      await api(path+'/projects',undefined,403);
      await staff('ready');
      await api(path+'/launch',{approve:true});
      await api(path+'/launch',{approve:true},409);
      const term=(await api(path)).deal;
      await api(path+'/renewal',{enabled:true});
      await api(path+'/renewal',{enabled:false});
      assert.equal((await api(path)).deal.end,term.end);
      assert.equal(new Date(term.end).getUTCFullYear(),new Date(term.start).getUTCFullYear()+1);
      await hook({...event,attempt:2});
      for(const name of ['A','B','C']) await api(path+'/projects',{name});
      await api(path+'/projects',{name:'D'},409);
      assert.equal((await api(path+'/projects/export')).length,3);
      assert.equal((await api(path)).documents.length,2);
    }
    const third=(await api('/businesses',{name:'Studio C'})).id;
    await select(third);
    const c=root(third);
    await api(c+'/request',{requirements:'Studio register',plan:'team'});
    const revision={scope:'Studio',terms:'Test',paise:120000,version:0};
    await admin.api('/platform'+c+'/quote',revision);
    const {quoteId}=(await api(c)).deal;
    await api(c+'/accept',{quoteId,agree:true});
    await api(c+'/checkout',{quoteId});
    Object.assign(links.at(-1),{status:'expired',amount_paid:0});
    await api(c+'/reconcile',{});
    await admin.api('/platform'+c+'/quote',{...revision,version:1});
    await api(c+'/checkout',{quoteId},409);
    assert.equal((await api(c)).deal.stage,'quoted');
    console.log('PASS expired unpaid checkout requires a new agreement');
    console.log('PASS scoped requests, immutable quote versions, agreement, server pricing, checkout retry');
    console.log('PASS forged callback, raw HMAC, wrong amount, duplicate and late events, gateway reconciliation');
    console.log('PASS payment gate, documents, implementation, launch, annual term, renewal off and plan limits');
    await select(first);
    const day=86400000;
    const expire=days=>mongoose.models.AnnualDeal.updateOne({businessId:first},
      {$set:{start:new Date(Date.now()-(365+days)*day),end:new Date(Date.now()-days*day)}});
    await expire(1);
    await api(a+'/projects');
    await api(a+'/projects',{name:'blocked'},403);
    await expire(8);
    await api(a+'/projects',undefined,403);
    await api(a+'/projects/export');
    await expire(38);
    await api(a+'/projects/export',undefined,403);
    await select(second);
    assert.equal((await api(b)).access.state,'active');
    await api(b+'/projects');
    const refund={event:'refund.processed',payload:{refund:{entity:{payment_id:'pay_test1'}}}};
    assert.equal((await hook(refund)).status,503);
    payments.get('pay_test1').amount_refunded=165000;
    assert.equal((await hook(refund)).status,204);
    await hook(refund);
    await api(b+'/projects',undefined,403);
    assert.equal((await api(b)).documents.length,3);
    console.log('PASS read-only grace, export window, tenant-local expiry, refund hold and single credit');
  } finally {global.fetch=real;}
}
module.exports={run};
