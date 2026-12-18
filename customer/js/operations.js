'use strict';
window.createOperations=({api,post,esc,date,action,refresh,title,tell})=>{
  let root,book,tab='overview',company;
  const names={overview:'Overview',contacts:'Contacts',catalogue:'Catalogue',stock:'Stock',
    sales:'Sales',expenses:'Expenses',reports:'Reports',setup:'Settings & data'};
  const money=n=>(n/100).toLocaleString('en-IN',{style:'currency',currency:'INR'});
  const opts=(items,format)=>items.map(i=>`<option value="${i._id}">${esc(format(i))}</option>`).join('');
  const records=(...kinds)=>book.records.filter(r=>kinds.includes(r.kind));
  const entries=kind=>book.journal.filter(r=>r.kind===kind);
  const has=key=>book.modules.includes(key);
  const find=key=>book.records.find(r=>r._id===key);
  const row=(left,right='')=>`<div class="op-row"><div>${left}</div><div>${right}</div></div>`;
  const empty=text=>`<p class="small">${text}</p>`;
  const select=(label,key,options)=>`<label>${label}<select name="${key}" required>${options}</select></label>`;
  const input=(label,key,value='',extra='required maxlength="100"')=>
    `<label>${label}<input name="${key}" value="${esc(value)}" ${extra}></label>`;
  const amount=paise=>input('Amount (₹)','amount',paise?(paise/100).toFixed(2):'',
    'type="number" inputmode="decimal" min="0.01" step="0.01" required');
  const form=(op,fields,button,id='')=>`<form data-task="ops" data-op="${op}" data-key="${id}">
    ${fields}<button>${button}</button></form>`;
  const card=(label,body)=>`<article class="stack"><h2>${label}</h2>${body}</article>`;
  const details=(label,body)=>`<details><summary>${label}</summary>${body}</details>`;
  const pair=body=>`<div class="op-pair">${body}</div>`;
  const ref=e=>(e.kind==='invoice'?'INV-':'#')+String(e.sequence).padStart(4,'0');
  const label=e=>{
    if(e.kind==='reversal') return 'Reversal of '+ref(book.journal.find(j=>j._id===e.reverses));
    if(e.kind==='payment') return e.method.toUpperCase()+' · '+ref(book.journal.find(j=>j._id===e.invoiceId));
    return esc(e.partyName||find(e.itemId)?.name);
  };
  function history(list) {
    return [...list].reverse().map(e=>{
      const canReverse=book.owner&&book.writable&&!e.reversed&&e.kind!=='reversal'&&!e.received;
      const note=`<p>${label(e)}${e.reason?' · '+esc(e.reason):''}</p>
        <p class="small">${date(e.createdAt)}${e.reversed?' · Reversed':''}</p>`;
      const reversal=e.reversed?book.journal.find(j=>j.reverses===e._id):null;
      const explanation=reversal?empty('Reversed '+date(reversal.createdAt)+' · '+esc(reversal.reason)):'';
      const correction=canReverse?details('Correct '+ref(e),form('reverse',input('Reason for reversal','reason'),'Post reversal',e._id)):'';
      return `<div>${row(`<b>${ref(e)} · ${e.kind}</b>${note}`,e.paise?money(e.paise):esc(e.quantity))}${explanation}${correction}</div>`;
    }).join('')||empty('No entries yet.');
  }
  function summary() {
    const t=book.totals;
    if(!t) return '';
    const data=[['Invoiced',t.invoiced],['Received',t.received],['Outstanding',t.open],['Expenses',t.expenses]];
    return `<div class="op-metrics">${data.map(([key,n])=>`<div><span>${key}</span><strong>${money(n)}</strong></div>`).join('')}</div>`+
      `<div class="op-cash">${row('Net cash · receipts less expenses','<b>'+money(t.cash)+'</b>')}
      <progress max="${t.invoiced||1}" value="${t.received}" aria-label="Share collected"></progress>
      <p>${t.invoiced?Math.round(t.received*100/t.invoiced)+'% collected':'No sales yet'} · ${t.invoices} active invoices · All time</p></div>`;
  }
  function dashboard() {
    if(!book.modules.length) return card('Set up your business',book.owner?
      '<p>Choose the modules your team needs to get started.</p>'+action('ops-tab','Choose modules','','setup'):
      '<p>Ask an owner to enable business modules.</p>');
    const due=entries('invoice').filter(i=>i.outstanding).reverse();
    const balances=has('sales')?card('Awaiting payment',
      (due.slice(0,4).map(i=>row(esc(i.partyName)+' · '+ref(i),money(i.outstanding))).join('')||empty('No open invoices.'))+
      action('ops-tab','View sales','link','sales')):'';
    const stockCard=has('stock')?card('On hand',
      (book.stock.slice(0,4).map(s=>row(esc(find(s.itemId).name),s.quantity+' units')).join('')||empty('No products yet.'))+
      action('ops-tab','View stock','link','stock')):'';
    const cards=balances&&stockCard?pair(balances+stockCard):balances+stockCard;
    return summary()+cards+
      card('Recent activity',history(book.journal.slice(-5)));
  }
  function setup() {
    const modules=Object.keys(book.dependencies).map(k=>`<label class="op-check"><input type="checkbox" name="modules" value="${k}" ${has(k)?'checked':''}>${names[k]}</label>`).join('');
    const config=book.writable?card('Business modules',form('modules',`<div class="op-pair">${modules}</div>
      <p class="small">Stock needs Catalogue. Sales needs Stock and Contacts. Expenses needs Contacts. Reports needs Sales and Expenses. Turning off a module hides its data, including in exports.</p>
      <p class="small">Pilot limit · ${book.limits.records} records and ${book.limits.postings} postings across all modules.</p>`,'Save modules')):'';
    const upload=book.writable&&(has('contacts')||has('catalogue'))?card('Import records',
      '<p>Upload a JSON array of up to 25 new records per batch. Prices use integer paise. Codes must be unique.</p>'+
      '<code>[{"kind":"customer","code":"C01","name":"Example Studio"}]</code>'+
      form('import','<label>Records file<input type="file" name="file" accept=".json,application/json" required></label>','Validate import')):'';
    return config+upload+card('Export data','<p>Download enabled modules only. Directory files contain up to 25 records per batch.</p>'+
      form('export','','Download journal and records')+
      Array.from({length:Math.ceil(book.records.length/25)},(_,i)=>form('directory','','Directory batch '+(i+1),i)).join(''));
  }
  function directory() {
    const contacts=tab==='contacts';
    const kinds=contacts?['customer','supplier']:['product','service'];
    function editor(r={}) {
      const kind=r._id?'':select('Type','kind',kinds.map(k=>`<option value="${k}">${k}</option>`).join(''));
      const code=r._id?'':input('Code','code','','required maxlength="24" pattern="[a-zA-Z0-9][a-zA-Z0-9_\\-]{0,23}"');
      const info=contacts?pair(input('Email','email',r.email,'type="email"')+input('Phone','phone',r.phone,'type="tel"'))+
        input('Notes','note',r.note,'maxlength="300"'):amount(r.paise);
      return form(r._id?'revise':'records',pair(kind+code)+input('Name','name',r.name)+info,r._id?'Save changes':'Add record',r._id);
    }
    return (book.writable?card(contacts?'New contact':'New item',editor()):'')+
      card(names[tab],records(...kinds).map(r=>`<div>${row(`<b>${esc(r.name)}</b><p class="small">${esc(r.code)} · ${r.kind}</p>`,
        contacts?esc([r.email,r.phone].filter(Boolean).join(' · ')):money(r.paise))}${r.note?'<p>'+esc(r.note)+'</p>':''}
        ${book.writable?details('Edit '+esc(r.code),editor(r)):''}</div>`).join('')||empty('No records yet.'));
  }
  function stock() {
    const products=records('product');
    if(!products.length) return card('Stock',empty('Add a product in Catalogue to start tracking stock.'));
    return (book.writable?card('Stock adjustment',form('stock',pair(select('Product','itemId',opts(products,r=>r.code+' · '+r.name))+
      input('Change (+ or − units)','quantity','','type="number" step="1" required'))+input('Reason','reason'),'Post adjustment')):'')+
      card('On hand',book.stock.map(r=>row(esc(find(r.itemId).name),r.quantity+' units')).join(''))+
      card('Movements',[...book.movements].reverse().map(m=>row(`${esc(find(m.itemId).code)} · ${esc(m.reason)}<p class="small">#${m.sequence} · ${date(m.createdAt)}</p>`,
        (m.quantity>0?'+':'')+m.quantity+' → '+m.balance)).join('')||empty('No movements yet.'))+
      card('Manual entries',history(entries('stock')));
  }
  function expenses() {
    const suppliers=records('supplier');
    const add=suppliers.length?form('expenses',pair(select('Supplier','supplierId',opts(suppliers,r=>r.code+' · '+r.name))+amount())+
      input('Description','reason'),'Record expense'):empty('Add a supplier in Contacts first.');
    return (book.writable?card('Paid expense',add):'')+card('Expenses',history(entries('expense')));
  }
  function line() {
    const items=records('product','service');
    return `<div class="op-line">${select('Product or service','itemId',opts(items,r=>r.code+' · '+r.name+' · '+money(r.paise)))}
      ${input('Units','quantity',1,'type="number" min="1" max="100000" required')}${action('ops-remove','Remove','link')}</div>`;
  }
  function sales() {
    const customers=records('customer'),invoices=entries('invoice');
    const open=invoices.filter(i=>i.outstanding);
    const invoice=customers.length&&records('product','service').length?form('invoices',
      select('Customer','customerId',opts(customers,r=>r.code+' · '+r.name))+
      `<div class="stack" data-lines>${line()}</div>${action('ops-add','+ Add line','secondary')}<output aria-live="polite"></output>`,
      'Post invoice'):empty('Add a customer and catalogue item before selling.');
    const payment=open.length?card('Record customer payment',form('payments',
      select('Open invoice','invoiceId',opts(open,i=>ref(i)+' · '+i.partyName+' · '+money(i.outstanding)))+
      pair(amount()+select('Method','method',['cash','bank','upi','card'].map(k=>`<option value="${k}">${k.toUpperCase()}</option>`).join('')))+
      '<p class="small">Record money already received. This does not collect a payment.</p>','Record payment')):'';
    return (book.writable?card('New sale',invoice)+payment:'')+card('Invoices',[...invoices].reverse().map(i=>
      `<div class="op-invoice"><div class="kicker">${esc(company)} · Pilot invoice</div>${history([i])}
      ${i.lines.map(l=>row(esc(l.name)+' × '+l.quantity+' @ '+money(l.unitPaise),money(l.quantity*l.unitPaise))).join('')}
      ${row('Outstanding',money(i.outstanding))}</div>`).join('')||empty('No invoices posted.'))+
      card('Payments',history(entries('payment')));
  }
  function reports() {
    const invoices=entries('invoice').filter(i=>!i.reversed);
    const balances=new Map();
    for(const i of invoices) balances.set(i.partyId,(balances.get(i.partyId)||0)+i.outstanding);
    return summary()+card('Customer balances',[...balances].map(([key,n])=>row(esc(find(key).name),money(n))).join('')||empty('No invoices.'))+
      card('Sales reconciliation',invoices.map(i=>row(ref(i)+' · '+esc(i.partyName),
        money(i.paise)+' − '+money(i.received)+' = '+money(i.outstanding))).join('')||empty('No sales.'))+
      card('Journal',history(book.journal));
  }
  async function view(scope,business) {
    if(root!==scope+'/operations') tab='overview';
    root=scope+'/operations';
    company=business.name;
    book=null;
    try {book=await api(root);} catch(error) {
      if(error.message!=='NO_ENTITLEMENT') throw error;
      const owner=business.role==='owner';
      const canExport=owner && (await api(scope+'/annual')).access.export;
      return title('Business operations','Access requires an active pilot or read-only grace period.')+
        (owner?action('annual','View annual plan','secondary'):'')+
        (canExport?form('export','','Export retained data'):'');
    }
    const keys=['overview',...book.modules];
    if(book.owner) keys.push('setup');
    if(!keys.includes(tab)) tab='overview';
    const views={overview:dashboard,setup,contacts:directory,catalogue:directory,stock,sales,expenses,reports};
    return `<div class="ops stack">${title(company,'Pilot · '+book.plan+' · '+(book.writable?'Active':'Read only'))}
      <nav aria-label="Business tools" class="op-tabs">${keys.map(k=>`<button data-action="ops-tab" data-id="${k}"
      aria-current="${k===tab?'page':'false'}">${names[k]}</button>`).join('')}</nav>${views[tab]()}</div>`;
  }
  function total(form) {
    if(!form) return;
    const rows=form.querySelectorAll('.op-line');
    let sum=0;
    for(const node of rows) {
      node.querySelector('button').hidden=rows.length===1;
      sum+=find(node.querySelector('select').value).paise*Number(node.querySelector('input').value);
    }
    form.querySelector('output').textContent='Invoice total · '+money(sum);
    form.querySelector('[data-action="ops-add"]').hidden=rows.length>=20;
  }
  function update(){total(document.querySelector('[data-op="invoices"]'));}
  document.addEventListener('input',e=>{if(e.target.closest('.op-line')) update();});
  async function click(task,id,button) {
    if(task==='ops-tab') {tab=id;return refresh();}
    if(task==='ops-add') document.querySelector('[data-lines]').insertAdjacentHTML('beforeend',line());
    if(task==='ops-remove') button.closest('.op-line').remove();
    update();
  }
  function download(value,name) {
    const a=document.createElement('a');
    a.href=URL.createObjectURL(new Blob([JSON.stringify(value,null,2)],{type:'application/json'}));
    a.download='creatarsh-'+name+'.json';
    a.click();
    setTimeout(()=>URL.revokeObjectURL(a.href),1000);
  }
  function paise(value) {
    if(!/^\d{1,9}(?:\.\d{1,2})?$/.test(value)) throw Error('INVALID_AMOUNT');
    const [whole,part='']=value.split('.');
    return Number(whole)*100+Number(part.padEnd(2,'0'));
  }
  async function submit(node) {
    const {op,key}=node.dataset;
    if(op==='export'||op==='directory') {
      const result=await api(root+'/export');
      if(op==='export') return download(result,'operations');
      const data=result.records.slice(25*key,25*key+25).map(r=>Object.fromEntries(
        ['name','kind','code','email','phone','note','paise'].filter(k=>k in r).map(k=>[k,r[k]])));
      return download(data,'records-'+(Number(key)+1));
    }
    const fields=new FormData(node);
    let data=Object.fromEntries(fields);
    const errors=items=>tell(items.map(e=>'Row '+e.row+' · '+e.code.replaceAll('_',' ').toLowerCase()).join(' / '),true);
    if(op==='import') {
      if(data.file.size>90000) throw Error('INVALID_BATCH');
      try {data={rows:JSON.parse(await data.file.text())};} catch {throw Error('INVALID_BATCH');}
      const preview=await post(root+'/validate',data);
      if(!preview.valid) return errors(preview.errors);
      if(!confirm('Import '+preview.count+' validated records into '+company+'?')) return;
    }
    if('amount' in data) {data.paise=paise(data.amount);delete data.amount;}
    if(op==='modules') data={modules:fields.getAll('modules'),version:book.version};
    if(op==='stock') data.quantity=Number(data.quantity);
    if(op==='revise') {
      const {kind,code,revision}=find(key);
      data={recordId:key,revision,values:{kind,code,...data}};
    }
    if(op==='invoices') data={customerId:data.customerId,lines:fields.getAll('itemId').map((itemId,i)=>({
      itemId,revision:find(itemId).revision,quantity:Number(fields.getAll('quantity')[i])
    }))};
    if(op==='reverse') data.entryId=key;
    if(['stock','invoices','payments','expenses','reverse'].includes(op)&&!confirm('Post to '+company+'? Corrections require an owner reversal.')) return;
    // Retain this key on uncertain transport failures so a retry is safe.
    if(!node.dataset.request) node.dataset.request=crypto.randomUUID().replaceAll('-','');
    let result;
    try {
      result=await post(root+'/'+op,{requestId:node.dataset.request,data});
    } catch(e) {
      if(e instanceof TypeError || e instanceof SyntaxError || e.message==='SERVICE_UNAVAILABLE') {
        return tell('No confirmation received. Retry this form unchanged or check the journal before submitting again.',true);
      }
      throw e;
    }
    if(result.errors) return errors(result.errors);
    await refresh(result.replay?'Already recorded.':'Saved to '+company+'.');
  }
  return {view,submit,click,update};
};
