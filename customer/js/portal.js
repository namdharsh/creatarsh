'use strict';
window.createPortal=({api,post,title,esc,date,action,refresh,tell})=>{
  const mine='/personal/relationships';
  let target='',root='',state,selected='',detail,preview,mode;
  const reset=()=>{target=root=selected='';state=detail=preview=null;};
  const money=n=>(n/100).toLocaleString('en-IN',{style:'currency',currency:'INR'});
  const badge=s=>`<span class="portal-tag">${esc(s)}</span>`;
  const list=items=>`<div class="cluster">${items.map(badge).join('')}</div>`;
  const btn=(task,label,id='',cls='secondary')=>action('portal-'+task,esc(label),cls,id);
  const card=(label,content)=>`<article class="stack"><h2>${esc(label)}</h2>${content}</article>`;
  const form=(op,body,label,key='')=>`<form data-task="portal" data-op="${op}" data-key="${esc(key)}">${body}<button>${label}</button></form>`;
  const field=(label,key,value='',extra='required maxlength="80"')=>`<label>${esc(label)}<input name="${key}" value="${esc(value)}" ${extra}></label>`;
  const check=(label,key,value,on)=>`<label class="op-check"><input type="checkbox" name="${key}" value="${esc(value)}" ${on?'checked':''}>${esc(label)}</label>`;
  const select=(label,key,items,selected)=>`<label>${esc(label)}<select name="${key}">${items.map(v=>
    `<option ${v===selected?'selected':''}>${esc(v)}</option>`).join('')}</select></label>`;
  const hero=info=>`<div class="portal-hero tone-${esc(info.theme)}"><span class="kicker">Customer portal</span>
    <h2>${esc(info.title)}</h2><p>${esc(info.summary)}</p>${list(info.modules)}</div>`;
  function fieldEditor(f={},columns=[]) {
    return `<div class="portal-field stack"><div class="op-pair">
      ${field('Field key','key',f.key,'required pattern="[a-z][a-z0-9_]{0,22}"')}
      ${field('Field label','label',f.label,'maxlength="50" required')}</div>
      <div class="op-pair">${select('Input type','type',state.kinds,f.type)}
      ${field('Choices separated by |','choices',f.choices?.join('|'),'maxlength="409"')}</div>
      <div class="cluster">${check('Required','required','1',f.required)}${check('Show in table','column','1',columns.includes(f.key))}
      ${btn('remove','Remove field','','link')}</div></div>`;
  }
  function designer(config) {
    const c=config||{theme:'forest',dashboard:['total','open'],groupBy:'module',modules:[],forms:[]};
    const tabs=Object.entries(state.registry).map(([key,need])=>{
      if(!state.enabled.includes(need)) return `<p>Enable ${esc(need)} to use ${esc(key)}.</p>`;
      const on=c.modules.includes(key);
      const checkbox=check(key,'modules',key,on);
      if(['notifications','invoices'].includes(key)) return checkbox;
      const f=c.forms.find(x=>x.module===key)||{fields:[{key:'details',label:'Details',required:true,type:'text'}],
        columns:['details'],label:{orders:'Place an order',appointments:'Request an appointment',support:'Ask for help'}[key]};
      return `<section>${checkbox}<fieldset class="stack" data-module="${key}" ${on?'':'hidden disabled'}>
        <legend>${key} form</legend><div class="op-pair">${field('Form heading','heading',f.label,'required maxlength="50"')}
        ${select('Workflow','workflow',key==='appointments'?['review']:['review','direct'],f.workflow)}</div>
        <div class="stack" data-fields>${f.fields.map(item=>fieldEditor(item,f.columns)).join('')}</div>
        ${btn('add','Add field')}</fieldset></section>`;
    }).join('');
    return form('draft',`<div class="op-pair">${field('Business title','title',c.title)}
      ${field('Page slug','slug',c.slug,'required pattern="[a-z0-9][a-z0-9\\-]{1,46}[a-z0-9]" '+(state.live?'readonly':''))}</div>
      <label>Public introduction<textarea required name="summary" maxlength="400">${esc(c.summary)}</textarea></label>
      ${select('Colour theme','theme',state.themes,c.theme)}
      <h3>Modules and forms</h3><p class="small">Review adds an acceptance step. Direct allows completion or decline. Field keys start with a lowercase letter. Use letters, digits and underscores.</p>
      ${tabs}<h3>Dashboard and report</h3>
      <div class="op-pair">${state.metrics.map(m=>check(m,'dashboard',m,c.dashboard.includes(m))).join('')}</div>
      ${select('Group report by','groupBy',['module','status'],c.groupBy)}`,'Save private draft');
  }
  document.addEventListener('change',e=>{
    if(!e.target.matches('[data-op="draft"] input[name=modules]')) return;
    const group=e.target.closest('section')?.querySelector('fieldset');
    if(group) group.disabled=group.hidden=!e.target.checked;
  });
  function readDesign(node) {
    const data=new FormData(node);
    const forms=Array.from(node.querySelectorAll('fieldset:not(:disabled)')).map(section=>{
      const fields=[],columns=['status','created'];
      section.querySelectorAll('.portal-field').forEach(row=>{
        const value=key=>row.querySelector('[name="'+key+'"]');
        const f={key:value('key').value,type:value('type').value,label:value('label').value,required:value('required').checked};
        if(f.type==='choice') f.choices=value('choices').value.split('|').map(v=>v.trim());
        if(value('column').checked) columns.push(f.key);
        fields.push(f);
      });
      return {module:section.dataset.module,workflow:section.querySelector('[name=workflow]').value,
        label:section.querySelector('[name=heading]').value,columns,fields};
    });
    return {schema:1,title:data.get('title'),slug:data.get('slug'),theme:data.get('theme'),summary:data.get('summary'),
      modules:data.getAll('modules'),dashboard:data.getAll('dashboard'),groupBy:data.get('groupBy'),forms};
  }
  function control(f) {
    const key='custom_'+f.key,required=f.required?'required':'';
    if(f.type==='choice') return `<label>${esc(f.label)}<select name="${key}" ${required}><option value="">Select</option>${f.choices.map(v=>`<option>${esc(v)}</option>`).join('')}</select></label>`;
    return field(f.label,key,'',required+(f.type==='number'?' type="number" step="1" min="-1000000" max="1000000"':' maxlength="400"'));
  }
  async function studio(scope,platform) {
    const lookup=platform?form('lookup',field('Business ID','target',target,'required pattern="[a-f0-9]{24}"'),'Open studio'):'';
    let html=title('Portal studio','Configure the public page and customer tools. Drafts stay private.')+lookup;
    if(platform&&!target) return html;
    const path=(platform?'/platform/businesses/'+target:scope)+'/portal/studio';
    if(root!==path) preview=null;
    root=path;
    try {state=await api(root);} catch(e) {
      if(e.message==='PLATFORM_STEP_UP') return html+action('challenge','Verify by email');
      throw e;
    }
    if(state.live) html+=`<a class="tag" target="_blank" rel="noopener" href="/b/${esc(state.config.slug)}">Live v${state.live} · /b/${esc(state.config.slug)} →</a>`;
    if(preview) {
      const c=preview.config;
      html+=card('Private preview · v'+preview.version,hero(preview.page)+c.forms.map(f=>
        `<fieldset disabled class="stack"><legend>${esc(f.label)}</legend>${f.fields.map(control).join('')}</fieldset>`).join('')+
        list(c.dashboard)+`<p>Report by ${esc(c.groupBy)}</p>`);
    }
    if(state.history.length) html+=card('Version history',state.history.map(v=>{
      let buttons=btn('preview','Preview v'+v.version,v.version);
      if(state.writable&&v.publishedAt&&v.version!==state.live) buttons+=btn('rollback','Restore v'+v.version,v.version);
      if(state.writable&&!v.publishedAt&&v.base===state.live&&v.version===state.counter&&preview?.version===v.version)
        buttons+=btn('publish','Publish v'+v.version,v.version,'');
      return `<div class="flex portal-line"><b>v${v.version} · ${v.version===state.live?'Live':v.publishedAt?'Published':'Draft'}</b>
        <div class="cluster">${buttons}</div></div>`;
    }).join(''));
    return html+(state.writable?card('Design a revision',designer(preview?.config||state.config)):'');
  }
  const description=r=>`<p class="small">${date(r.createdAt)} · v${r.version} · ${esc(r.module)} · ${esc(r.status)}</p>
    ${r.slot?`<p>Requested time · ${date(r.slot)}</p>`:''}
    ${r.item?.name?`<p>${esc(r.item.name)} × ${r.item.quantity} · ${money(r.item.quantity*r.item.unitPaise)}</p>`:''}
    ${r.answers.map(a=>`<p>${esc(a.label)} · ${esc(a.value)}</p>`).join('')}`;
  function table(f) {
    const rows=state.rows.filter(r=>r.module===f.module);
    if(!rows.length) return card(f.label,'<p>No requests yet.</p>');
    const cells=r=>f.columns.map(key=>{
      const value=key==='status'?r.status:key==='created'?date(r.createdAt):r.answers.find(a=>a.key===key)?.value;
      return `<td>${esc(value??'—')}</td>`;
    }).join('');
    const labels=f.columns.map(k=>f.fields.find(v=>v.key===k)?.label||k);
    return card(f.label,`<div class="portal-table" tabindex="0"><table><thead><tr><th>Customer</th>
      ${labels.map(l=>`<th>${esc(l)}</th>`).join('')}</tr></thead><tbody>${rows.map(r=>
      `<tr><td>${esc(state.customers.find(c=>c._id===r.contactId)?.name)}</td>${cells(r)}</tr>
      <tr><td colspan="${labels.length+1}"><details><summary>Request ${r._id.slice(-6)}</summary>
      ${description(r)}<div class="cluster">${state.writable?r.next.map(next=>btn('transition','Mark '+next,r._id+'-'+next)).join(''):''}
      ${state.writable&&r.mayNotify?btn('notify','Approve notification',r._id):''}</div></details></td></tr>`).join('')}</tbody></table></div>`);
  }
  async function queue(scope) {
    root=scope+'/portal';
    try {state=await api(root);} catch(e) {
      if(e.message==='NO_PUBLICATION') return title('Customer desk','Publish a page in Portal studio before inviting customers.');
      throw e;
    }
    const contacts=state.customers.map(c=>{
      const link=state.links.find(l=>l.contactId===c._id);
      const canRevoke=link&&['pending','active'].includes(link.state);
      const permissions=link?.state==='active'?list(link.grants):
        state.writable&&c.email?`<details><summary>Invite permissions</summary><div class="cluster">${state.modules.map(k=>check(k,'grant',k,true)).join('')}</div></details>`:'';
      return `<div class="portal-line flex"><div><b>${esc(c.name)}</b> · ${esc(c.code)}
        <p class="small">${esc(c.email||'No email')} · ${esc(link?.state||'unlinked')}</p>${permissions}</div>
        <div class="cluster">${state.writable&&c.email&&link?.state!=='active'?btn('invite','Invite '+c.code,c._id):''}
        ${state.writable&&canRevoke?btn('revoke','Revoke',link._id,'link danger'):''}</div></div>`;
    }).join('');
    return title('Customer desk','Verified relationships and customer requests')+
      `<div class="op-metrics">${state.dashboard.map(m=>`<div><span>${esc(m.key)}</span><strong>${m.value}</strong></div>`).join('')}</div>`+
      card('Requests by '+state.groupBy,state.rows.length?list(Object.entries(state.report).map(([k,v])=>k+' · '+v)):'<p>No requests yet.</p>')+
      card('Customer access',contacts||'<p>Add customers in Business operations first.</p>')+
      state.forms.map(table).join('');
  }
  function request(f) {
    let extra='';
    if(f.module==='appointments') extra=field('Preferred time (local)','slot','','type="datetime-local" required');
    if(f.module==='orders') {
      if(!detail.catalogue.length) return card(f.label,'<p>No catalogue items available.</p>');
      extra=`<label>Product or service<select name="itemId">${detail.catalogue.map(i=>
        `<option value="${i._id}">${esc(i.name)} · ${money(i.paise)}</option>`).join('')}</select></label>`+
        field('Quantity','quantity',1,'required type="number" min="1" max="100"')+
        '<p class="small">This sends a request. No payment is collected.</p>';
    }
    return card(f.label,form('request',extra+f.fields.map(control).join(''),'Submit request',f.module));
  }
  function invoice(i) {
    return `<div class="portal-line"><div class="flex"><b>INV-${String(i.number).padStart(4,'0')}</b>${badge(i.voided?'Reversed':i.due?'Open':'Paid')}</div>
      <p class="small">${date(i.issued)}</p>
      ${i.lines.map(l=>`<p>${esc(l.name)} × ${l.quantity} · ${money(l.unitPaise*l.quantity)}</p>`).join('')}
      <p><strong>${money(i.paise)}</strong> · Received ${money(i.received)} · Due ${money(i.due)}</p></div>`;
  }
  async function relationships() {
    const links=await api(mine);
    const active=links.find(l=>l.linkId===selected);
    if(!active) return title('My businesses','Customer relationships linked to your verified account.')+
      (links.map(l=>`<div class="portal-hero tone-${l.theme}"><h2>${esc(l.title)}</h2>${list(l.modules)}${btn('open','Open '+l.title,l.linkId)}</div>`).join('')||
      '<p>Open an invitation from a business to link your account.</p>');
    root=mine+'/'+active.businessId+'/'+active.linkId;
    detail=await api(root);
    let html=btn('back','All businesses')+hero(detail.page);
    if(detail.notifications) html+=card('Notifications',
      (detail.notices.map(n=>`<p>${esc(n.module)} · ${n.requestId.slice(-6)} · ${esc(n.status)} · ${date(n.createdAt)}</p>`).join('')||
      '<p>No approved updates.</p>')+(detail.writable?btn('consent',detail.consent?'Turn updates off':'Allow in-app updates'):''));
    if(detail.page.modules.includes('invoices')) html+=card('Invoices',detail.invoices.map(invoice).join('')||'<p>No invoices.</p>');
    if(detail.forms.length) html+=card('Your requests',detail.rows.map(r=>`<div class="portal-line"><strong>${r._id.slice(-6)}</strong>${description(r)}</div>`).join('')||'<p>No requests yet.</p>');
    if(detail.writable) html+=detail.forms.map(request).join('');
    return html;
  }
  async function view(page,scope) {
    if(page!==mode) {preview=null;selected='';mode=page;}
    let content;
    try {
      if(page==='relationships') content=await relationships();
      else if(page==='desk') content=await queue(scope);
      else content=await studio(scope,page==='customize');
    } catch(e) {
      if(['NO_ENTITLEMENT','MODULE_DISABLED'].includes(e.message)) return title('Portal unavailable','Check annual access and enable Contacts in Business operations.');
      throw e;
    }
    return '<div class="portal stack">'+content+'</div>';
  }
  async function claim(token,email) {
    try {
      const info=await post('/customer-links/preview',{token});
      return title('Connect to '+info.title,'Signed in as '+email+' · /b/'+info.slug)+
        list(info.modules)+form('claim',info.notifications?check('Allow approved in-app updates','consent','yes',false):'','Link my account')+
        action('dismiss','Cancel');
    } catch(e) {
      if(e.message!=='INVALID_LINK') throw e;
      return title('Invitation unavailable','Check the invited email or request a fresh link.')+action('dismiss','Dismiss');
    }
  }
  async function submit(node) {
    const {op,key}=node.dataset,data=new FormData(node);
    if(op==='lookup') {
      target=data.get('target');
      document.querySelector('#app').replaceChildren();
      return refresh();
    }
    if(op==='draft') {
      const result=await post(root+'/draft',{counter:state.counter,base:state.live,config:readDesign(node)});
      preview=await post(root+'/preview',result);
      return refresh('Private draft saved. Review before publishing.');
    }
    const f=detail.forms.find(f=>f.module===key);
    const body={module:key,version:detail.version,values:{}};
    for(const input of f.fields) {
      const value=data.get('custom_'+input.key);
      if(value!=='') body.values[input.key]=input.type==='number'?Number(value):value;
    }
    if(key==='orders') {
      body.itemId=data.get('itemId');
      body.quantity=Number(data.get('quantity'));
      body.revision=detail.catalogue.find(i=>i._id===body.itemId).revision;
    }
    if(key==='appointments') body.slot=new Date(data.get('slot')).toISOString();
    if(!node.dataset.request) node.dataset.request=crypto.randomUUID().replaceAll('-','');
    await post(root+'/requests',{...body,requestKey:node.dataset.request});
    return refresh('Request received.');
  }
  async function click(task,id,button) {
    if(task==='add') {
      const container=button.closest('fieldset').querySelector('[data-fields]');
      if(container.childElementCount<8) container.insertAdjacentHTML('beforeend',fieldEditor());
      return;
    }
    if(task==='remove') {button.closest('.portal-field').remove();return;}
    if(task==='open'||task==='back') {selected=id;return refresh();}
    if(task==='preview') {preview=await post(root+'/preview',{version:Number(id)});return refresh();}
    if(task==='file') {
      const file=await api('/personal/files/'+id);
      const a=document.createElement('a');
      a.href=URL.createObjectURL(new Blob([file.text],{type:'text/plain'}));
      a.download=file.name;
      a.click();
      setTimeout(()=>URL.revokeObjectURL(a.href),1000);
      return;
    }
    let data;
    if(task==='consent') data={enabled:!detail.consent};
    else if(task==='invite') {
      const c=state.customers.find(c=>c._id===id);
      const grants=Array.from(button.closest('.portal-line').querySelectorAll('[name=grant]:checked'),n=>n.value);
      if(!grants.some(k=>k!=='notifications')) throw Error('INVALID_GRANTS');
      if(!confirm('Invite '+c.email+' to access '+grants.join(', ')+' for this customer?')) return;
      data={contactId:id,revision:c.revision,grants};
    } else if(task==='revoke') data={linkId:id};
    else if(task==='transition'||task==='notify') {
      const [requestId,next]=id.split('-');
      data={requestId,status:state.rows.find(r=>r._id===requestId).status,next};
    } else data={version:Number(id),base:state.live};
    if(['publish','rollback','revoke','notify'].includes(task)&&!confirm('Confirm '+button.textContent+'? This takes effect immediately.')) return;
    await post(root+'/'+task,data);
    preview=null;
    return refresh(task==='invite'?'Invitation sent.':'Changes saved.');
  }
  return {view,submit,click,claim,reset};
};
