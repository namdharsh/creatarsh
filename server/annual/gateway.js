'use strict';
const crypto=require('node:crypto');
const {ensure,Fault}=require('../identity/validation');
const base='https://api.razorpay.com/v1/';
const linkId=/^plink_[a-zA-Z0-9]+$/;
const paymentId=/^pay_[a-zA-Z0-9]+$/;
async function call(path,body) {
  const {ANNUAL_KEY_ID:key,ANNUAL_KEY_SECRET:secret}=process.env;
  ensure(process.env.NODE_ENV!=='production' && /^rzp_test_[a-zA-Z0-9]+$/.test(key),503,'TEST_ONLY');
  try {
    const res=await fetch(base+path,{method:body?'POST':'GET',redirect:'error',signal:AbortSignal.timeout(8000),
      headers:{Authorization:'Basic '+Buffer.from(key+':'+secret).toString('base64'),'Content-Type':'application/json'},
      body:JSON.stringify(body)});
    if(!res.ok) throw Error();
    return await res.json();
  } catch {throw new Fault(503,'GATEWAY_UNAVAILABLE');}
}
function verifyLink(link,deal,quote) {
  ensure(linkId.test(link.id) && (!deal.linkId||deal.linkId===link.id) &&
    link.reference_id===String(quote._id) && link.notes?.businessId===String(deal.businessId) &&
    link.amount===quote.paise && link.currency==='INR',409,'GATEWAY_MISMATCH');
}
async function create(deal,quote) {
  const reference_id=String(quote._id);
  const list=await call('payment_links?reference_id='+reference_id);
  const matches=(list.payment_links||list.items||[]).filter(l=>l.reference_id===reference_id);
  ensure(matches.length<=1,409,'GATEWAY_MISMATCH');
  const link=matches[0]||await call('payment_links',{amount:quote.paise,currency:'INR',reference_id,
    accept_partial:false,expire_by:Math.floor(+deal.checkoutUntil/1000),description:'Creatarsh annual test subscription',
    notes:{businessId:String(deal.businessId)},notify:{sms:false,email:false},reminder_enable:false});
  verifyLink(link,deal,quote);
  ensure(/^https:\/\/rzp\.io\/[a-zA-Z0-9/_-]+$/.test(link.short_url),409,'GATEWAY_MISMATCH');
  return {linkId:link.id,url:link.short_url};
}
async function verify(deal,quote) {
  ensure(linkId.test(deal.linkId),409,'NO_CHECKOUT');
  const link=await call('payment_links/'+deal.linkId);
  verifyLink(link,deal,quote);
  if(!deal.paymentId && ['expired','cancelled'].includes(link.status) && link.amount_paid===0) return {expired:true};
  if(!deal.paymentId && link.status!=='paid') return null;
  ensure(link.status==='paid' && link.amount_paid===quote.paise,409,'GATEWAY_MISMATCH');
  const ids=(link.payments||[]).map(p=>p.payment_id).filter(p=>paymentId.test(p));
  ensure(ids.length===1 && (!deal.paymentId||deal.paymentId===ids[0]),409,'GATEWAY_MISMATCH');
  const p=await call('payments/'+ids[0]);
  ensure(p.id===ids[0] && p.captured===true && ['captured','refunded'].includes(p.status) &&
    p.amount===quote.paise && p.currency==='INR' && Number.isSafeInteger(p.amount_refunded) &&
    p.amount_refunded>=0 && p.amount_refunded<=quote.paise &&
    (p.status!=='refunded'||p.amount_refunded===quote.paise) &&
    Number.isSafeInteger(p.created_at) && p.created_at*1000<=Date.now()+60000 &&
    p.created_at*1000<=+deal.checkoutUntil,409,'GATEWAY_MISMATCH');
  return {id:p.id,refund:p.amount_refunded,paidAt:new Date(p.created_at*1000)};
}
function event(raw,signature) {
  ensure(Buffer.isBuffer(raw)&&/^[a-f0-9]{64}$/.test(signature),401,'BAD_SIGNATURE');
  const mac=crypto.createHmac('sha256',process.env.ANNUAL_WEBHOOK_SECRET).update(raw).digest();
  ensure(crypto.timingSafeEqual(mac,Buffer.from(signature,'hex')),401,'BAD_SIGNATURE');
  let data;
  try {data=JSON.parse(raw);} catch {throw new Fault(400,'INVALID_EVENT');}
  return {data,hash:crypto.createHash('sha256').update(raw).digest('hex')};
}
module.exports={create,verify,event};
