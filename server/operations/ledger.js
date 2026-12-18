'use strict';
const {fields,text,ensure,id}=require('../identity/validation');
const {find,integer,moduleFor,requireModule}=require('./validation');

function deltas(entry) {
  if(entry.kind==='stock') return [[String(entry.itemId),entry.quantity]];
  if(entry.kind!=='invoice') return [];
  return entry.lines.filter(l=>l.kind==='product').map(l=>[String(l.itemId),-l.quantity]);
}

// A bounded pilot journal is folded in sequence within one snapshot. A sale and
// its stock movements cannot diverge because they share the same immutable row.
function project(entries) {
  const index=new Map(), reversed=new Set(),paid=new Map(),onHand=new Map(),movements=[];
  const totals={invoiced:0,received:0,expenses:0,open:0,cash:0,invoices:0};
  for(const event of entries) {
    const undo=event.kind==='reversal';
    const entry=undo?index.get(String(event.reverses)):event;
    const sign=undo?-1:1;
    index.set(String(event._id),event);
    if(undo) reversed.add(String(event.reverses));
    for(const [itemId,n] of deltas(entry)) {
      const quantity=sign*n;
      const balance=(onHand.get(itemId)||0)+quantity;
      onHand.set(itemId,balance);
      movements.push({itemId,quantity,balance,sequence:event.sequence,createdAt:event.createdAt,
        reason:entry.kind==='invoice'?(undo?'Sale reversed':'Sale'):event.reason});
    }
    if(entry.kind==='invoice') {
      totals.invoiced+=sign*entry.paise;
      totals.invoices+=sign;
    }
    if(entry.kind==='expense') totals.expenses+=sign*entry.paise;
    if(entry.kind==='payment') {
      const key=String(entry.invoiceId);
      paid.set(key,(paid.get(key)||0)+sign*entry.paise);
      totals.received+=sign*entry.paise;
    }
  }
  totals.open=totals.invoiced-totals.received;
  totals.cash=totals.received-totals.expenses;
  return {index,reversed,paid,onHand,movements,totals};
}
function posting(op,input,records,entries,mods) {
  const {index,reversed,paid,onHand}=project(entries);
  let entry,source,sign=1;
  if(op==='reverse') {
    fields(input,['entryId','reason']);
    const key=id(input.entryId);
    source=ensure(index.get(key),404,'REFERENCE_NOT_FOUND');
    ensure(source.kind!=='reversal'&&!reversed.has(key),409,'ALREADY_REVERSED');
    requireModule(mods,moduleFor(source.kind));
    ensure(source.kind!=='invoice'||!paid.get(key),409,'REVERSE_PAYMENTS_FIRST');
    sign=-1;
    entry={kind:'reversal',reverses:key,reason:text(input.reason,200)};
  } else if(op==='stock') {
    fields(input,['itemId','quantity','reason']);
    const item=find(records,input.itemId,['product']);
    ensure(typeof input.quantity==='number');
    integer(Math.abs(input.quantity),100000);
    entry={kind:'stock',itemId:item._id,quantity:input.quantity,reason:text(input.reason,200)};
  } else if(op==='invoices') {
    fields(input,['customerId','lines']);
    const customer=find(records,input.customerId,['customer']);
    ensure(Array.isArray(input.lines)&&input.lines.length>0&&input.lines.length<=20);
    const seen=new Set();
    let total=0;
    const lines=input.lines.map(l=>{
      fields(l,['itemId','quantity','revision']);
      const item=find(records,l.itemId,['product','service']);
      ensure(!seen.has(l.itemId),400,'DUPLICATE_LINE');
      ensure(l.revision===item.revision,409,'STALE_RECORD');
      seen.add(l.itemId);
      const quantity=integer(l.quantity,100000);
      total=integer(total+quantity*item.paise);
      return {itemId:item._id,kind:item.kind,name:item.name,code:item.code,quantity,unitPaise:item.paise};
    });
    entry={kind:'invoice',partyId:customer._id,partyName:customer.name,lines,paise:total};
  } else if(op==='payments') {
    fields(input,['invoiceId','paise','method']);
    const invoice=find(entries,input.invoiceId,['invoice']);
    ensure(!reversed.has(input.invoiceId),409,'ALREADY_REVERSED');
    const paise=integer(input.paise);
    ensure(paise+(paid.get(input.invoiceId)||0)<=invoice.paise,409,'OVERPAYMENT');
    ensure(['cash','bank','upi','card'].includes(input.method));
    entry={kind:'payment',invoiceId:invoice._id,paise,method:input.method};
  } else {
    ensure(op==='expenses');
    fields(input,['supplierId','paise','reason']);
    const supplier=find(records,input.supplierId,['supplier']);
    entry={kind:'expense',partyId:supplier._id,partyName:supplier.name,paise:integer(input.paise),reason:text(input.reason,200)};
  }
  for(const [key,delta] of deltas(source||entry)) {
    ensure((onHand.get(key)||0)+sign*delta>=0,409,'INSUFFICIENT_STOCK');
  }
  return {...entry,sequence:entries.length+1};
}
function snapshot(records,entries,modules) {
  const has=key=>modules.includes(key);
  const {index,reversed,paid,onHand,movements,totals}=project(entries);
  const visible=records.filter(r=>has(moduleFor(r.kind)));
  const journal=entries.filter(e=>{
    const original=e.kind==='reversal'?index.get(String(e.reverses)):e;
    return has(moduleFor(original.kind));
  }).map(e=>{
    const key=String(e._id);
    const row={...e,reversed:reversed.has(key)};
    if(e.kind==='invoice') {
      row.received=paid.get(key)||0;
      row.outstanding=row.reversed?0:e.paise-row.received;
    }
    return row;
  });
  const result={records:visible,journal};
  if(has('stock')) {
    result.movements=movements;
    result.stock=visible.filter(r=>r.kind==='product').map(r=>({itemId:r._id,quantity:onHand.get(String(r._id))||0}));
  }
  if(has('reports')) result.totals=totals;
  return result;
}
module.exports={posting,snapshot};
