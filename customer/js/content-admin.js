'use strict';
(() => {
  const cms=document.querySelector('#cms');
  const message=document.querySelector('#message');
  let session,state,revision,site,busy=false,dirty=false,tab='home';
  const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const date=value=>esc(new Date(value).toLocaleString());
  const action=(key,label,style='button light',id='')=>
    `<button type="button" class="${style}" data-action="${key}" data-id="${id}">${label}</button>`;
  const previewPaths=()=>{
    const saved=revision.site;
    const prefixes={plans:'pricing',policies:'legal',pages:'pages',tools:'tools',industries:'industries',products:'products'};
    const paths=['/',...saved.headings.map(h=>h.path),...Object.keys(prefixes).flatMap(k=>saved[k].map(i=>'/'+prefixes[k]+'/'+i.slug))];
    return `<select id="previewPath" aria-label="Preview page">${paths.map(path=>`<option>${esc(path)}</option>`).join('')}</select>`;
  };
  const preview=n=>`<a class="button light" target="_blank" rel="noopener" href="/admin/preview/${n}">Preview</a>`;
  const errors={
    SIGN_IN_REQUIRED:'Your session ended. Sign in again.',
    EDITOR_REQUIRED:'This account cannot edit site content.',
    REVIEWER_REQUIRED:'A publisher must review this revision.',
    STEP_UP_REQUIRED:'Use Verify by email, confirm in this browser and retry within five minutes.',
    CSRF_REQUIRED:'Your sign-in changed. Reload this page.',
    APPROVAL_EXPIRED:'The reviewer’s permissions changed. Save a new draft and request review.',
    STALE_BASE:'The live version changed. Open the live version and reapply your changes.',
    INVALID_TIME:'Choose a future time in your local time zone.',
    INVALID_TRANSITION:'This revision changed. Refresh its status.',
    INDEPENDENT_REVIEW_REQUIRED:'Another publisher must approve your work.',
    RATE_LIMITED:'Please wait before trying again.',
    TOO_LARGE:'The site exceeds the maximum snapshot size. Shorten the content and use the media library for images.',
    INVALID_INPUT:'Check the form. Only the listed content fields are accepted.'
  };
  async function api(path,data) {
    const options={cache:'no-store',credentials:'same-origin',redirect:'error'};
    if (data) Object.assign(options,{method:'POST',body:JSON.stringify(data),
      headers:{'Content-Type':'application/json','X-CSRF-Token':session.csrf}});
    const response=await fetch('/api/v1'+path,options);
    const result=response.status===204?null:await response.json();
    if (!response.ok) throw new Error(result.error?.code||(response.status===413?'TOO_LARGE':'UNAVAILABLE'));
    return result;
  }
  function tell(value='',error=false) {
    message.className=error?'error':'';
    message.textContent=value;
    if (value) message.scrollIntoView({block:'nearest'});
  }
  function status(doc) {
    const label=doc.number===state.live?'Live':doc.status;
    return `<span class="badge ${doc.status}">${esc(label)}</span>`;
  }
  function toolbar() {
    const {number:n,status:stage,author,base}=revision;
    const own=author===session.user.id;
    const reviewer=['publisher','admin'].includes(session.user.platformRole);
    const fresh=base===state.live;
    const available=[];
    if (fresh && stage==='draft'&&own) available.push(action('submit','Submit for approval','button'));
    if (fresh && stage==='submitted'&&!own&&reviewer) available.push(action('approve','Approve','button'));
    if (fresh && stage==='approved'&&(own||reviewer)) available.push(action('publish','Publish now','button'),
      '<input id="time" type="datetime-local" aria-label="Local publication time">',action('schedule','Schedule'));
    if (['draft','submitted','approved','scheduled'].includes(stage)&&(own||reviewer))
      available.push(action('withdraw',stage==='scheduled'?'Cancel schedule':'Withdraw','plain danger'));
    if (stage==='published'&&n!==state.live&&reviewer) available.push(action('rollback','Restore this version'));
    return `<div class="flex heading"><div><span class="kicker">Site management · ${esc(session.user.platformRole)}</span>
      <h1>Content studio</h1><p class="sub">Live version ${state.live} · ${esc(session.user.email)}</p></div>
      <div class="cluster">${action('challenge','Verify by email')}${action('save','Save draft','button')}</div></div>
      <div class="panel controls flex">
        <div class="cluster"><strong>Revision ${n}</strong>${status(revision)}${previewPaths()}${preview(n)}${action('refresh','Refresh','plain')}</div>
        <div class="cluster">${available.join('')}</div>
      </div><div id="pending" class="hint" hidden>Unsaved changes. Save a draft to preview or submit your edits.</div>
      ${stage==='scheduled'?`<p class="hint">Scheduled for ${date(revision.scheduledFor)} in this browser’s time zone.</p>`:''}
      ${stage==='submitted'&&own?'<p class="hint">Waiting for an independent publisher to approve this revision.</p>':''}
      ${!fresh&&n!==state.live?'<p class="hint">Viewing an older revision. Review the latest live content before making changes.</p>':''}`;
  }
  function render(focus=false) {
    const entries=Object.entries(state.sets).map(([key,def])=>[key,def.label,def.single?'':site[key].length]);
    entries.push(['history','Revision history','']);
    cms.innerHTML=toolbar()+`<div class="layout"><aside aria-label="Content sections"><span class="kicker">Website</span>
      ${entries.map(([key,label,count])=>`<button data-page="${key}" ${key===tab?'aria-current="page"':''}>${esc(label)}<span>${count}</span></button>`).join('')}</aside>
      <label class="mobile">Content section<select id="tabs">${entries.map(([key,label])=>`<option value="${key}" ${key===tab?'selected':''}>${esc(label)}</option>`).join('')}</select></label>
      <section id="editor" tabindex="-1">${tab==='history'?historyList():form()}</section></div>`;
    document.querySelector('#pending').hidden=!dirty;
    if(focus) document.querySelector('#editor').focus();
  }
  function historyList() {
    const rows=state.history;
    return `<div class="flex bar"><h2>Revision history</h2>${action('latest','Latest revisions','plain')}</div>
      <div class="history">${rows.map(doc=>`<div class="panel flex">
        <div><strong>Revision ${doc.number}</strong> ${status(doc)}
        <p class="sub">${date(doc.createdAt)}${doc.restoredFrom?' · Restored from '+doc.restoredFrom:''}
        ${doc.author===session.user.id?' · By you':''}</p></div>
        <div class="cluster">${preview(doc.number)}${action('open','Open','button',doc.number)}</div></div>`).join('')||
        '<p>No earlier revisions.</p>'}</div>${rows.length===30?action('older','Older revisions','plain',rows.at(-1).number):''}`;
  }
  function control(row,name,index,def) {
    const attrs=`data-field="${name}" data-index="${index}" ${def.optional?'':'required'}`;
    const value=esc(row[name]);
    const options=def.options || (name==='media'?['',...site.media.map(m=>m.slug)]:null);
    const wide=def.multiline||def.max>150;
    let input;
    if(options) input=`<select ${attrs}>${options.map(option=>`<option value="${esc(option)}" ${row[name]===option?'selected':''}>${esc(option||'None')}</option>`).join('')}</select>`;
    else if(wide) input=`<textarea ${attrs} rows="${def.max>2000?8:3}" maxlength="${def.max}">${value}</textarea>`;
    else input=`<input ${attrs} maxlength="${def.max}" value="${value}">`;
    return `<label class="${wide?'wide':''}">${esc(def.label)}${input}</label>`;
  }
  function form() {
    const set=state.sets[tab],rows=set.single?[site[tab]]:site[tab];
    const editable=!set.single&&!set.fixed;
    const help={
      home:'Leave the image reference empty to use the original illustration.',
      navigation:'Use existing site paths such as /products, /industries, /tools and /pricing.',
      sections:'Set the page path to / for home or to an existing full path for another page.',
      media:'Use '+state.assets.join(' or ')+'. Configured storage also supports approved SHA-256 filenames ending in .png, .jpg or .webp.',
      plans:'Annual INR uses integer paise. Leave the amount empty for Free and Annual quote. These display prices cannot charge a customer.',
      tools:'Choose an installed tool. Registry entries only control discovery.',
      policies:'Use plain text. Separate paragraphs with a blank line. Review legal changes before submission.'
    };
    return `<div class="flex bar"><h2>${esc(set.label)}</h2>${editable?action('add','Add entry'):''}</div>
      ${help[tab]?`<p class="hint">${esc(help[tab])}</p>`:''}
      ${rows.map((row,index)=>`<div class="form panel">
        ${set.single?'':`<div class="flex record"><h3>${esc(row.title||row.label||row.slug||'New entry')}</h3>
        ${editable?`<div class="cluster">${index?action('up','Move up','plain',index):''}
          ${index<rows.length-1?action('down','Move down','plain',index):''}${action('remove','Remove','plain danger',index)}</div>`:''}</div>`}
        ${tab==='media'&&revision.site.media.some(m=>m.slug===row.slug && m.source===row.source)?
          `<a href="/admin/preview/${revision.number}/media/${esc(row.slug)}" class="plain" target="_blank" rel="noopener">View saved image</a>`:''}
        ${Object.entries(set.fields).map(([name,def])=>control(row,name,index,def)).join('')}</div>`).join('')||
        '<p class="panel">No entries yet.</p>'}`;
  }
  function mark() {
    dirty=true;
    document.querySelector('#pending').hidden=false;
  }
  async function open(number) {
    state=await api('/cms');
    revision=await api('/cms/revisions/'+(number||state.live));
    site=structuredClone(revision.site);
    dirty=false;
    history.replaceState(null,'','/admin?revision='+revision.number);
    render();
  }
  async function click(key,id) {
    if(['add','up','down','remove'].includes(key)) {
      const rows=site[tab];
      if (key==='add') {
        rows.push(Object.fromEntries(Object.entries(state.sets[tab].fields).map(([name,def])=>[name,def.integer?null:def.options?.[0]||''])));
      } else if(key==='remove') {
        if (!confirm('Remove this entry from your draft?')) return;
        rows.splice(id,1);
      } else {
        const next=id+(key==='up'?-1:1);
        [rows[id],rows[next]]=[rows[next],rows[id]];
      }
      mark();
      render();
      if(key==='add') document.querySelector('#editor .panel:last-child [data-field]').focus();
      return;
    }
    if (key==='save') {
      if (!dirty) return tell('Edit a field before saving a new draft.');
      const base=revision.number===state.live?state.live:revision.base;
      const draft=await api('/cms/revisions',{base,site});
      await open(draft.number);
      return tell('Draft saved. Preview this revision before submitting.');
    }
    if (key==='challenge') {
      await api('/platform/challenge',{});
      return tell('Open the email in this browser and confirm access. Then return here and retry within five minutes.');
    }
    if (key==='older'||key==='latest') {
      const result=await api('/cms'+(key==='older'?'?before='+id:''));
      state.history=result.history;
      return render(true);
    }
    if (key==='refresh'||key==='open') {
      if(dirty&&!confirm('Discard unsaved changes and reload?')) return;
      if(key==='open') tab='home';
      return open(id||revision.number);
    }
    if(dirty) return tell('Save your changes before continuing.',true);
    const payload={};
    if(key==='schedule') {
      const value=document.querySelector('#time').value;
      if(!value||new Date(value)<=new Date()) return tell(errors.INVALID_TIME,true);
      payload.scheduledFor=new Date(value).toISOString();
    }
    if(key==='rollback') payload.expectedLive=state.live;
    if(['rollback','publish','withdraw','schedule'].includes(key)&&
      !confirm(`${key==='rollback'?'Replace the live site with':'Confirm '+key+' for'} revision ${revision.number}?`)) return;
    const doc=await api('/cms/revisions/'+revision.number+'/'+key,payload);
    await open(doc.number);
    tell('Revision '+doc.number+' is '+doc.status+'.');
  }
  async function run(fn) {
    if(busy) return;
    busy=true;
    cms.inert=true;
    tell();
    try {await fn();} catch(e) {
      const code=e.message;
      if(['SIGN_IN_REQUIRED','EDITOR_REQUIRED','CSRF_REQUIRED'].includes(code)) {
        cms.innerHTML='<a class="button" href="/login">Sign in</a>';
        site=revision=null;
        dirty=false;
      }
      const reason=code.startsWith('INVALID_CONTENT_')?'Check '+code.slice(16).replaceAll('_',' ')+'. Use plain text and existing references.':
        errors[code]||'Could not complete this request. Check the connection and refresh the page.';
      tell(reason,true);
    } finally {cms.inert=false;busy=false;}
  }
  cms.addEventListener('input',e=>{
    const {field,index}=e.target.dataset;
    if(!field) return;
    const row=state.sets[tab].single?site[tab]:site[tab][index];
    const value=e.target.value;
    row[field]=field==='paise'?(value===''?null:/^[0-9]{1,12}$/.test(value)?Number(value):value):value;
    mark();
  });
  cms.addEventListener('change',e=>{
    if(e.target.id==='previewPath') {
      document.querySelector('.controls a').href='/admin/preview/'+revision.number+'?path='+encodeURIComponent(e.target.value);
    }
    if(e.target.id==='tabs'){tab=e.target.value;render(true);}});
  cms.addEventListener('click',e=>{
    const button=e.target.closest('button');
    if(!button) return;
    if(button.dataset.page){tab=button.dataset.page;return render(true);}
    run(()=>click(button.dataset.action,Number(button.dataset.id)));
  });
  window.addEventListener('beforeunload',e=>{if(dirty){e.preventDefault();e.returnValue=true;}});
  window.addEventListener('pageshow',e=>{if(e.persisted) location.reload();});
  if(window.BroadcastChannel) {
    const changes=new BroadcastChannel('creatarsh-session');
    changes.onmessage=()=>{dirty=false;cms.replaceChildren();location.reload();};
  }
  run(async()=>{
    session=await api('/session');
    const number=new URLSearchParams(location.search).get('revision');
    await open(/^[1-9]\d{0,11}$/.test(number)?number:null);
  });
})();
