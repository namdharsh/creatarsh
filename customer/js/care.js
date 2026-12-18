'use strict';
window.createCare=({api,post,esc,title,action,date,refresh,tell})=>{
  let root='',before='',target='',active=false,items=[];
  function reset() {root=before=target='';active=false;items=[];}
  function card(row,staff) {
    const key=row._id;
    const button=(op,label)=>action('care-'+op,label,'link',key);
    const reply=staff&&row.status!=='resolved'?`<details><summary>Respond to request</summary>
      <form data-task="care-reply" data-id="${key}">
      <label>Response visible to requester<textarea name="reply" maxlength="1600" rows="3" required>${esc(row.reply)}</textarea></label>
      <label>Update status<select name="status"><option value="in_progress">In progress</option><option value="resolved">Resolved</option></select></label>
      <button>Save response</button></form></details>`:'';
    const controls=staff&&!row.redactedAt?`<div class="actions">
      ${row.hold?button('release','Release hold'):button('hold','Place on hold')}
      ${row.status==='resolved'?button('preview','Preview retention'):''}</div>`:'';
    return `<article class="stack care-item">
      <div class="row between"><span class="kicker">${esc(row.kind)} · ${date(row.createdAt)}</span>
      <span class="tag">${esc(row.status.replace('_',' '))}${row.hold?' · on hold':''}</span></div>
      <div><h3>${esc(row.subject)}</h3><p>${esc(row.message)}</p></div>
      ${row.reply?`<div class="care-answer"><strong>Support response</strong><p>${esc(row.reply)}</p></div>`:''}
      <p class="small">Reference ${key}</p>${reply}${controls}</article>`;
  }
  function reliability(data) {
    return `<details class="panel"><summary>Service health · ${data.inflight} in flight</summary>
      <p class="small">Since ${date(data.started)} · current process only</p><div class="stack">
      ${Object.entries(data.counters).map(([key,v])=>`<p><strong>${esc(key)}</strong> · ${v.requests} requests · ${v.errors} errors · ${v.denied} denied · ${v.limited} limited · ${v.slow} slow</p>`).join('')}
      <h3>Recent alerts</h3>${data.events.map(e=>`<p>${date(e.at)} · ${esc(e.area)} · ${esc(e.event.replaceAll('_',' '))}</p>`).join('')||'<p>No alerts in this process.</p>'}
      </div></details>`;
  }
  async function view(page,scope,business) {
    const staff=page==='queue';
    const endpoint=(staff?'/platform'+(target?'/businesses/'+target:''):scope)+'/care';
    if(root!==endpoint) {before='';items=[];}
    root=endpoint;
    let intro=title('Support & data',business?'Requests are shared with all owners of '+business.name+'.':'Get help with your personal workspace or request a copy of your data.');
    let panel=`<div class="panel stack">
      <h2>New request</h2>
      <form data-task="care-open">
        <div class="care-fields"><label>Topic<select name="kind"><option value="support">General support</option>
        <option value="export">Data export</option><option value="retention">Retention review</option></select></label>
        <label>Subject<input name="subject" maxlength="100" required></label></div>
        <label>How can we help?<textarea name="message" rows="3" maxlength="1600" aria-describedby="care-help" required></textarea></label>
        <p class="small" id="care-help">Only share details needed by the support team. Leave out passwords, payment details and private files.</p>
        <div><button>Send request</button></div>
      </form></div>
      <details class="panel"><summary>Download your data</summary>
        <p>Get a JSON copy of your ${business?'business requests':'profile and requests'}. Export notes separately in Notes. For other records, request a data export above.</p>
        ${action('care-download','Download support JSON','secondary')}</details>`;
    if(staff) {
      let metrics;
      try {metrics=await api('/platform/reliability');}
      catch(e) {
        if(e.message!=='STEP_UP_REQUIRED') throw e;
        return title('Support queue','Confirm your platform access by email to continue.')+action('challenge','Send confirmation','');
      }
      intro=title('Support queue','Review personal requests or enter a business ID to open its queue.');
      panel=reliability(metrics)+`<form class="panel inline" data-task="care-scope">
        <label>Business ID (blank for personal)<input name="businessId" pattern="[a-f0-9]{24}" value="${esc(target)}"></label>
        <button>Load queue</button></form>`;
    }
    const params=new URLSearchParams();
    if(active) params.set('active','1');
    if(before) params.set('before',before);
    const data=await api(root+'?'+params);
    items=data.cases;
    return intro+`<div class="stack care">${panel}
      <div class="row between"><h2>${staff?(target?'Business requests':'Personal requests'):'Your requests'}</h2>
      ${action('care-filter',active?'Show all':'Show active only')}</div>
      ${items.map(row=>card(row,staff)).join('')||`<div class="empty"><h3>No ${active?'active ':''}requests</h3><p>${staff?'Check the selected queue.':'Updates and replies will appear here.'}</p></div>`}
      <div class="actions">${before?action('care-page','Latest'):''}${data.nextBefore?action('care-page','Older requests','link',data.nextBefore):''}</div></div>`;
  }
  const revision=id=>items.find(row=>row._id===id).revision;
  async function submit(task,id,data) {
    if(task==='care-scope') {target=data.businessId;before='';return refresh();}
    if(task==='care-open') {
      await post(root,data);
      before='';
      return refresh('Request submitted. Check this page for a reply.');
    }
    await post(root+'/'+id,{...data,op:'reply',revision:revision(id)});
    return refresh('Response saved.');
  }
  async function click(task,id) {
    if(task==='care-page') {before=id;return refresh();}
    if(task==='care-filter') {active=!active;before='';return refresh();}
    if(task==='care-download') {
      const data=await api(root+'/export');
      while(data.nextBefore) {
        const next=await api(root+'/export?before='+data.nextBefore);
        data.cases.push(...next.cases);
        data.nextBefore=next.nextBefore;
      }
      const a=document.createElement('a');
      a.href=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));
      a.download='creatarsh-support.json';
      a.click();
      setTimeout(()=>URL.revokeObjectURL(a.href),1000);
      return;
    }
    const op=task.slice(5);
    const body={op,revision:revision(id)};
    if(op==='preview') {
      const result=await post(root+'/'+id,body);
      if(!result.eligible) return tell('Keep this request. It is on hold or was resolved less than 90 days ago.');
      if(!result.canApply) return tell('Eligible for review. Production redaction is disabled.');
      if(!confirm('Permanently clear the subject, message and response for this test request?')) return;
      body.op='apply';
      body.confirmation=result.confirmation;
    } else if(!confirm(op==='release'?'Release the retention hold?':'Protect this request from retention cleanup?')) return;
    await post(root+'/'+id,body);
    return refresh('Request updated.');
  }
  return {reset,view,submit,click};
};
