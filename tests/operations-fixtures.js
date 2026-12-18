'use strict';
const {account}=require('./storefront-fixtures');
const {randomBytes}=require('node:crypto');
const assert=require('node:assert/strict');
const modules=['contacts','catalogue','stock','sales','expenses','reports'];
const command=data=>({requestId:randomBytes(16).toString('hex'),data});

async function pilot(base,messages,name='pilot') {
  const owner=await account(base,messages,name);
  const admin=await account(base,messages,'staff'+name,'admin');
  await admin.elevate();
  async function launch(label) {
    const api=owner.api;
    const businessId=(await api('/businesses',{name:label})).id;
    const root='/businesses/'+businessId;
    const select=()=>api('/workspaces/switch',{businessId});
    await select();
    const path=root+'/operations';
    const annual=root+'/annual/';
    const staff=(op,body={})=>admin.api('/platform'+annual+op,body);
    await api(path,undefined,403);
    await api(path+'/modules',command({modules,version:0}),403);
    await api(annual+'request',{requirements:'Studio operations',plan:'starter'});
    await staff('quote',{scope:'Pilot',terms:'Synthetic pilot',version:0,paise:100000});
    const {quoteId}=(await api(root+'/annual')).deal;
    await api(annual+'accept',{quoteId,agree:true});
    const real=global.fetch;
    let link;
    // Only the test runner substitutes provider HTTP responses.
    global.fetch=async(url,options)=>{
      if(url.startsWith(base+'/')) return real(url,options);
      assert.ok(url.startsWith('https://api.razorpay.com/v1/'));
      if(options.method==='POST') {
        link={...JSON.parse(options.body),id:'plink_'+businessId,short_url:'https://rzp.io/i/test'};
        return Response.json(link);
      }
      if(url.includes('?')) return Response.json({payment_links:[]});
      const id='pay_'+businessId;
      if(url.endsWith(link.id)) return Response.json({...link,status:'paid',amount_paid:link.amount,payments:[{payment_id:id}]});
      assert.ok(url.endsWith(id));
      return Response.json({id,status:'captured',captured:true,amount:link.amount,currency:'INR',amount_refunded:0,created_at:Math.floor(Date.now()/1000)});
    };
    try {
      await api(annual+'checkout',{quoteId});
      await api(annual+'reconcile',{});
    } finally {global.fetch=real;}
    await api(path,undefined,403);
    await staff('implement');
    await staff('ready');
    await api(annual+'launch',{approve:true});
    const read=()=>api(path);
    const post=(op,data,status=200)=>api(path+'/'+op,command(data),status);
    return {root,path,read,post,select,businessId};
  }
  return {owner,admin,launch};
}
module.exports={pilot,modules,command};
