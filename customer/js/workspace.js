'use strict';
(() => {
  const app=document.querySelector('#app');
  const header=document.querySelector('#session');
  const notice=document.querySelector('#notice');
  const home=header.innerHTML;
  const changes=window.BroadcastChannel ? new BroadcastChannel('creatarsh-session') : null;
  const fragments=new URLSearchParams(location.hash.slice(1));
  if (location.hash) history.replaceState(null,'',location.pathname);
  let openRelationships=fragments.has('relationships');
  let link=['claim','verify','recover','join','elevate'].find(key=>fragments.has(key));
  let token=fragments.get(link);
  fragments.delete(link);
  let page=({'/register':'register','/forgot-password':'recover'})[location.pathname] || 'login';
  let state, business, scope, busy=false, before='';
  const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const date=s=>esc(new Date(s).toLocaleString(undefined,{dateStyle:'medium',timeStyle:'short'}));
  const action=(id,title,cls='link',target='')=>
    `<button type="button" class="${cls}" data-action="${id}" data-id="${esc(target)}">${title}</button>`;
  const field=(label,name,type='text',auto='off',max=80)=>
    `<label>${label}<input required type="${type}" name="${name}" autocomplete="${auto}" maxlength="${max}" ${type==='password'?'minlength="12"':''}></label>`;
  const email=field('Email address','email','email','email',254);
  const password=field('New password','password','password','new-password',72)+'<p class="small">Use 12 or more characters, up to 72 bytes.</p>';
  const title=(label,description)=>`<div class="workspace-heading"><div class="kicker">${esc(business?.role||'Personal workspace')}</div>
    <h1>${esc(label)}</h1><p>${esc(description)}</p></div>`;
  const errors={
    INVALID_GRANTS:'Select at least one customer module under Invite permissions.',
    SLUG_LOCKED:'The published address is permanent.',
    SLUG_TAKEN:'That address is in use. Save a draft with another slug.',
    INVALID_SCHEMA:'Check field keys, choices and modules. Choose at least one dashboard metric and a customer module.',
    STALE_VERSION:'A newer version is available. Reload before continuing.',
    CONTACT_CHANGED:'Check the contact address and reload.',
    LINK_EXISTS:'Revoke existing access before inviting again.',
    IDENTITY_BOUND:'This contact is already bound to another identity.',
    SLOT_EXPIRED:'That time has passed.',
    SLOT_TAKEN:'A visit is already approved at that time.',
    CONFLICT:'This change conflicts with a saved record. Refresh the workspace.',
    NOT_PERMITTED:'Check notification consent and current access.',
    GATEWAY_UNAVAILABLE:'Test gateway unavailable. Retry to recover the same checkout.',
    GATEWAY_MISMATCH:'Payment details did not match. Contact support.',
    INVALID_STAGE:'This stage has changed. Reload the request.',
    QUOTE_EXPIRED:'Ask support for a new quotation.',
    STALE_QUOTE:'Reload to see the latest quotation.',
    PLAN_LIMIT:'Your plan limit has been reached.',
    NO_ENTITLEMENT:'This plan does not currently permit that action.',
    MODULE_DISABLED:'This module is disabled. Check Settings & data.',
    MODULE_DEPENDENCY:'Enable the required modules listed below.',
    INVALID_AMOUNT:'Enter a positive amount with up to two decimal places or a valid whole quantity.',
    INVALID_CODE:'Use a unique code with letters, numbers, hyphens or underscores.',
    DUPLICATE_CODE:'This code already exists.',
    INVALID_PHONE:'Check the phone number.',
    INVALID_BATCH:'Use a valid JSON array with 1–25 records, up to 90 KB.',
    STALE_RECORD:'Reload the workspace to see the latest records and prices.',
    REQUEST_CONFLICT:'This request has already been used. Check the journal before trying again.',
    DUPLICATE_LINE:'Use a single line per item and change its quantity.',
    REFERENCE_NOT_FOUND:'A selected record is unavailable in this workspace.',
    OVERPAYMENT:'Payment exceeds the outstanding balance.',
    REVERSE_PAYMENTS_FIRST:'Reverse received payments first.',
    ALREADY_REVERSED:'This entry has already been reversed.',
    INSUFFICIENT_STOCK:'Not enough units in stock. Check the Stock tab.',
    INVALID_EMAIL:'Check the email address.',
    PLATFORM_STEP_UP:'Verify your platform access again.',
    INVALID_CREDENTIALS:'Check your email and password. Complete email verification before signing in.',
    INVALID_LINK:'This link is invalid, expired or for another account. Request a new link.',
    MAIL_UNAVAILABLE:'Email delivery failed. Please try again later.',
    INVALID_PASSWORD:'Use at least 12 characters and no more than 72 bytes.',
    INVALID_INPUT:'Check the fields and try again. Use a single line for each note.',
    LAST_OWNER:'Promote another member to owner first. Every business needs an owner.',
    RATE_LIMITED:'Too many requests. Please wait 15 minutes and try again.',
    ALREADY_MEMBER:'This person is already a member.',
    SIGN_IN_REQUIRED:'Your session ended. Sign in again.',
    CSRF_REQUIRED:'Your session changed. Review your workspace and try again.',
    WORKSPACE_MISMATCH:'Your workspace changed. Check the selection before continuing.',
    ACCESS_DENIED:'Your role does not allow this action.',
    NOT_FOUND:'That item is no longer available.',
    CASE_LIMIT:'Request limit reached. Check existing requests before trying again.',
    CASE_CHANGED:'This request changed. Reopen the queue to review it.',
    RETENTION_BLOCKED:'This request cannot be cleared. Check its hold and preview again.',
    INVITATION_LIMIT:'The business has reached its 100 pending invitation limit.',
    WORKSPACE_LIMIT:'This account has reached its 50 workspace limit.',
    REVISION_LIMIT:'Revision quota reached. Contact support to review the history.',
    NOTE_LIMIT:'This workspace has reached its 500 note limit.',
    STEP_UP_REQUIRED:'Confirm your platform access by email first.'
  };
  function tell(message='',error=false) {
    notice.className=error?'error':'';
    notice.textContent=message;
    if (message) notice.scrollIntoView({block:'nearest'});
  }
  async function api(path,method='GET',body={}) {
    const init={method,credentials:'same-origin',redirect:'error',cache:'no-store'};
    if (method!=='GET') {
      init.body=JSON.stringify(body);
      init.headers={'Content-Type':'application/json','X-CSRF-Token':state.csrf};
    }
    const response=await fetch('/api/v1'+path,init);
    const value=response.status===204?null:await response.json();
    if (!response.ok) throw new Error(value?.error?.code || 'UNAVAILABLE');
    return value;
  }
  const post=(path,data)=>api(path,'POST',data);
  const screens={
    login:['Welcome back','Sign in to your Creatarsh account.',email+field('Password','password','password','current-password',72),'Sign in'],
    register:['Create an account','We’ll send you a link to verify your email and set your password.',email,'Send verification link'],
    verify:['Finish signing up','Choose your display name and password.',field('Your name','name','text','name')+password,'Verify and continue'],
    recover:['Forgot password?','Enter your email to request a secure reset link.',email,'Send reset link'],
    reset:['Reset password','Resetting your password ends every active session.',password,'Save new password']
  };
  function signIn(view) {
    const [name,description,fields,button]=screens[view];
    const help=['join','claim'].includes(link)?'<p class="small">Use the invited address. If you’re new, create an account and reopen your invitation after verification.</p>':'';
    return `<section class="auth">
      <div class="art"><div class="kicker">Creatarsh workspace</div>
        <h2>One account.<br><span>Every workspace.</span></h2>
        <p>Keep your personal notes private and your teams connected.</p>
        <svg class="orbits" viewBox="0 0 500 240" aria-hidden="true">
          <g fill="none" stroke="#b8f6bf" stroke-width="1.3" transform="rotate(-24 250 145)">
            ${[0,1,2,3,4,5,6,7].map(i=>`<ellipse opacity="${0.2+i*.08}" cx="250" cy="${173-i*8}" rx="230" ry="74"/>`).join('')}
            <circle fill="#d5f69c" cx="20" cy="117" r="9"/><circle fill="white" cx="480" cy="173" r="6"/>
          </g></svg>
      </div><div class="sign">
      <div><h1>${name}</h1><p>${description}</p></div>${help}
      <form data-task="${view}">${fields}<button>${button}</button></form>
      <div class="actions">${view==='login'?action('register','Create account')+action('recover','Forgot password?'):action('login','Back to sign in')}</div>
      </div></section>`;
  }
  let targetBusiness='';
  const annualRoot=()=> (page==='pipeline'?'/platform/businesses/'+targetBusiness:scope)+'/annual';
  async function annualView() {
    const admin=page==='pipeline';
    const form=(op,label,fields='')=>`<form data-task="annual-${op}">${fields}<button>${label}</button></form>`;
    const hidden=(name,value)=>`<input type="hidden" name="${name}" value="${esc(value)}">`;
    const long= (label,name)=>field(label,name,'text','off',1500);
    let html=title(admin?'Implementation':'Annual plan','Test workspace · No live charges');
    if(admin) {
      html+=form('lookup','Open request','<label>Business ID<input name="target" required pattern="[a-f0-9]{24}"></label>');
      if(!targetBusiness) return html;
    }
    const root=annualRoot();
    let data;
    try {data=await api(root);} catch(e) {
      if(e.message==='PLATFORM_STEP_UP') return html+action('challenge','Verify by email');
      throw e;
    }
    const {deal:d,plans,quotes,policy,documents,access}=data;
    html+=`<div class="stack"><article><div class="kicker">Proposed terms</div><p>${esc(policy)}</p></article>`;
    if(!d) return html+(admin?'<p>No request for this business.</p>':form('request','Send requirements',
      `<label>Annual plan<select name="plan">${Object.entries(plans).map(([p,n])=>`<option value="${esc(p)}">${esc(p)} · ${n} projects</option>`).join('')}</select></label>`+
      long('What should we build?','requirements')) )+'</div>';
    html+=`<article><div class="kicker">${esc(d.plan)} · ${esc(d.stage.replaceAll('_',' '))}</div>
      <h2>Requirements</h2><p>${esc(d.requirements)}</p><p class="small">Business ID for support · <code>${esc(d.businessId)}</code></p></article>`;
    const q=quotes[0];
    const quoteCard=v=>`<article><div class="kicker">Quotation ${v.version} · ${v.limit} projects</div>
      <h2>₹${(v.paise/100).toFixed(2)} / year</h2><p>${esc(v.scope)}</p><p>${esc(v.terms)}</p>
      <p class="small">Accept by ${date(v.validUntil)}</p></article>`;
    if(q) html+=quoteCard(q);
    if(quotes.length>1) html+='<details><summary>Previous quotations</summary>'+quotes.slice(1).map(quoteCard).join('')+'</details>';
    if(admin) {
      if(['lead','quoted','expired_checkout'].includes(d.stage)||(d.stage==='accepted'&&Date.parse(q.validUntil)<=Date.now()+1200000))
        html+=form('quote','Issue quotation',hidden('version',d.version)+long('Agreed scope','scope')+
          long('Agreement and refund terms','terms')+'<label>Annual amount in paise<input type="number" name="paise" min="100" max="100000000" required></label>');
      if(d.stage==='verified') html+=form('implement','Start implementation');
      if(d.stage==='implementing') html+=form('ready','Mark ready for owner approval');
    } else {
      if(d.stage==='quoted') html+=Date.parse(q.validUntil)<=Date.now()?'<p>Expired. Ask support for a revised quote.</p>':
        form('accept','Accept quotation',hidden('quoteId',q._id)+'<label><input type="checkbox" required name="agree">I accept this scope, price and agreement.</label>');
      if(['accepted','checkout'].includes(d.stage)) {
        if(d.checkoutUntil&&Date.parse(d.checkoutUntil)<=Date.now()) html+='<p>Checkout expired. Reconcile before requesting a new quote.</p>';
        else html+=d.url?`<a href="${esc(d.url)}" target="_blank" rel="noreferrer">Open Razorpay test checkout</a>`:
          form('checkout','Create test checkout',hidden('quoteId',q._id));
      }
      if(d.stage==='ready') html+=form('launch','Approve launch and start year',hidden('approve','yes'));
      if(d.stage==='launched'&&access.write) html+=form('renewal',d.renewal?'Turn renewal off':'Turn renewal on',hidden('enabled',!d.renewal));
    }
    if(d.linkId) html+=form('reconcile','Reconcile payment');
    if(documents.length) html+=`<article><h2>Test documents</h2>${documents.map(v=>`<p>${esc(v.kind)} · ₹${(v.paise/100).toFixed(2)} · ${date(v.issuedAt)}</p>`).join('')}${form('documents','Download documents (JSON)')}</article>`;
    if(d.start) html+=`<p>${date(d.start)} – ${date(d.end)} · ${esc(access.state)} · Renewal ${d.renewal?'on':'off'}</p>`;
    if(!admin&&access.read) {
      const items=await api(root+'/projects');
      html+=`<article><h2>Projects · ${items.length} / ${access.limit}</h2>${items.map(i=>`<p>${esc(i.name)}</p>`).join('')}${access.write&&items.length<access.limit?form('projects','Add project',field('Project name','name')):''}</article>`;
    }
    if(!admin&&access.export) html+=form('download','Export projects (JSON)');
    return html+'</div>';
  }
  async function annualSubmit(op,data) {
    if(op==='lookup') {targetBusiness=data.target;app.replaceChildren();return refresh();}
    const root=annualRoot();
    if(['documents','download'].includes(op)) {
      const items=op==='documents'?(await api(root)).documents:await api(root+'/projects/export');
      const a=document.createElement('a');
      a.href=URL.createObjectURL(new Blob([JSON.stringify(items,null,2)],{type:'application/json'}));
      a.download='annual-'+op+'.json';
      a.click();
      setTimeout(()=>URL.revokeObjectURL(a.href),1000);
      return;
    }
    if(op==='quote') {data.version=Number(data.version);data.paise=Number(data.paise);}
    if(op==='accept') data.agree=data.agree==='on';
    if(op==='launch') data.approve=data.approve==='yes';
    if(op==='renewal') data.enabled=data.enabled==='true';
    const result=await post(root+'/'+op,data);
    return refresh(op==='reconcile'&&!result.verified?'No verified payment found.':'');
  }
  const operations=window.createOperations({api,post,esc,date,action,refresh,title,tell});
  const portal=window.createPortal({api,post,title,esc,date,action,refresh,tell});
  const care=window.createCare({api,post,esc,title,action,date,refresh,tell});
  const nav={care:'Support & data',queue:'Support queue',relationships:'My businesses',studio:'Portal studio',desk:'Customer desk',customize:'Customization',operations:'Business operations',annual:'Annual plan',pipeline:'Implementation',dashboard:'Overview',notes:'Notes',create:'New business',team:'Team',audit:'Activity',security:'Sessions',platform:'Platform'};
  function layout(content,keys) {
    const options=state.businesses.map(b=>`<option value="${b.id}" ${b.id===state.businessId?'selected':''}>${esc(b.name)} · ${b.role}</option>`);
    return `<div class="layout"><aside>
      <div><strong>${esc(state.user.name)}</strong><p class="small">${esc(state.user.email)}</p></div>
      <label>Workspace<select id="switch"><option value="">Personal</option>${options.join('')}</select></label>
      <nav class="navlist" aria-label="Workspace">${keys.map(key=>`<button data-action="${key}" ${page===key?'aria-current="page"':''}>${nav[key]}</button>`).join('')}</nav>
      ${state.storefront?`<nav class="destinations" aria-label="Account links"><a href="/products">Products</a><a href="/tools">Personal tools</a>
        ${['admin','editor','publisher'].includes(state.user.platformRole)?'<a href="/admin">Content studio</a>':''}</nav>`:''}
      </aside><section class="stack">${content}</section></div>`;
  }
  function editor(task,id='',value='',label='New note') {
    return `<form data-task="${task}" data-id="${id}" class="inline">
      <label>${label}<input name="text" value="${esc(value)}" required maxlength="1000"></label>
      <button>${task==='note'?'Add note':'Save'}</button></form>`;
  }
  async function notes() {
    const items=await api(scope+'/notes'+(before?'?before='+before:''));
    const write=business?.role!=='viewer';
    const canExport=!business||business.role==='owner';
    const list=items.map(n=>`<article class="stack">
      <div class="row between"><span class="small">${date(n.updatedAt)}</span>${write?action('remove','Delete','link danger',n._id):''}</div>
      <p>${esc(n.text)}</p>
      ${!business&&state.portal?action('portal-file','Download text file','link',n._id):''}
      ${n.comments.map(c=>`<p class="small">↳ ${esc(c.text)}</p>`).join('')}
      ${write?`<details><summary>Edit or comment</summary><div class="stack">
        ${editor('edit',n._id,n.text,'Edit note')}${editor('comment',n._id,'','Add comment')}</div></details>`:''}
      </article>`).join('');
    return title(business?.name||'Personal notes',business?'Notes shared with this business.':'Only you can read these notes.')+
      (write?`<div class="panel">${editor('note')}</div>`:'')+
      `<div class="row between"><h2>Notes</h2>${canExport?action('export','Export JSON'):''}</div>`+
      (list||'<div class="empty"><h3>No notes here yet</h3><p>New notes will appear here.</p></div>')+
      `<div class="actions">${before?action('notes','Latest'):''}${items.length===100?action('older','Older notes','link',items.at(-1)._id):''}</div>`;
  }
  const roles=current=>`<label>Role<select name="role">${(current?['viewer','editor','owner']:['viewer','editor'])
    .map(r=>`<option ${r===current?'selected':''}>${r}</option>`).join('')}</select></label>`;
  async function team() {
    const {members,invitations}=await api(scope+'/members');
    return title('Team',business.name)+
      `<div class="panel stack"><h2>Invite a member</h2><p>Viewers can read notes. Editors can also change and delete them.</p>
        <form class="inline" data-task="invite">${email}${roles()}<button>Send invite</button></form></div>
        <h2>Members</h2>${members.map(m=>`<article class="stack"><div><strong>${esc(m.name)}</strong>
          <p>${esc(m.email)}</p></div><form data-task="role" data-id="${m.id}" class="inline">${roles(m.role)}
          <button class="secondary">Update role</button>${action('revoke','Revoke access','link danger',m.id)}</form></article>`).join('')}
        <h2>Pending invitations</h2>${invitations.map(i=>`<article class="row between"><p>${esc(i.email)} · ${i.role}</p>
          ${action('cancel','Cancel invite','link danger',i._id)}</article>`).join('')||'<p>No invitations pending.</p>'}`;
  }
  async function security() {
    const items=await api('/sessions');
    return title('Active sessions','Sessions end after 30 minutes of inactivity or 12 hours in total.')+
      items.map(s=>`<article class="row between"><div><strong>Signed in ${date(s.createdAt)}</strong>
      <p class="small">Last active ${date(s.updatedAt)}</p></div>${s._id===state.sessionId?'<span class="tag">This session</span>':action('end','End session','link danger',s._id)}</article>`).join('');
  }
  async function events(platform) {
    const items=await api((platform?'/platform':scope)+'/audit');
    return title(platform?'Platform activity':'Activity','Up to 100 recent events.')+items.map(e=>`<article>
      <strong>${esc(e.action.replaceAll('_',' '))}</strong><p class="small">${date(e.createdAt)} · ${esc(e.actorId||'System')}</p></article>`).join('');
  }
  async function view() {
    if (link==='verify'||link==='recover') return signIn(link==='verify'?'verify':'reset');
    if (!state.user) return signIn(screens[page]?page:'login');
    business=state.businesses.find(b=>b.id===state.businessId);
    scope=business?'/businesses/'+business.id:'/personal';
    const keys=['notes','create'];
    if(state.storefront) keys.unshift('dashboard');
    if (business?.role==='owner') keys.push('team','audit');
    if(state.portal) {
      if(!business) keys.push('relationships');
      if(business?.role==='owner') keys.push('desk','studio');
      if(state.user.platformRole==='admin') keys.push('customize');
    }
    if(state.operations&&business) keys.unshift('operations');
    if(state.annual&&business?.role==='owner') keys.push('annual');
    if(state.annual&&state.user.platformRole==='admin') keys.push('pipeline');
    if(!business||business.role==='owner') keys.push('care');
    if(state.user.platformRole==='admin') keys.push('queue');
    keys.push('security');
    if (state.user.platformRole==='admin') keys.push('platform');
    if (!keys.includes(page)) page=keys[0];
    let content;
    if(state.portal&&link==='claim') {
      content=await portal.claim(token,state.user.email);
    } else if (link==='join'||link==='elevate') {
      const join=link==='join';
      let prompt='Confirm platform access';
      if (join) {
        try {
          const invite=await post('/invitations/preview',{token});
          prompt='Join '+invite.name+' as '+invite.role+'?';
        } catch(e) {
          if (e.message!=='INVALID_LINK') throw e;
          return layout(title('Invitation unavailable','Check the invited address or request another link. Signed in as '+state.user.email)+
            action('dismiss','Dismiss'),keys);
        }
      }
      content=title(prompt,'Signed in as '+state.user.email)+
        `<div class="actions">${action(link,join?'Accept invitation':'Confirm access','')}${action('dismiss','Dismiss')}</div>`;
    } else if(['relationships','desk','studio','customize'].includes(page)) {
      content=await portal.view(page,scope);
    } else if(page==='care'||page==='queue') {
      content=await care.view(page,scope,business);
    } else if(page==='operations') {
      content=await operations.view(scope,business);
    } else if(page==='annual'||page==='pipeline') {
      content=await annualView();
    } else if (page==='dashboard') {
      const catalog=await api('/storefront');
      const businesses=state.businesses.map(b=>action('choose',esc(b.name)+' · '+esc(b.role),'secondary',b.id)).join('');
      const tools=catalog.tools.map(t=>`<a class="tool-entry" href="${esc(t.path)}"><h3>${esc(t.title)}</h3><p>${esc(t.summary)}</p></a>`).join('');
      content=title('Welcome, '+state.user.name,business?'Working in '+business.name:'Your personal workspace')+
        `<div class="panel stack"><h2>Your workspaces</h2>
        <div class="actions">${action('choose','Personal','secondary')}${businesses}${action('create','New business +','link')}</div>
        ${action('notes',business?'Open team notes':'Open personal notes','')}</div>
        <div class="panel stack"><div class="row between"><h2>Personal tools</h2><a href="/search">Search catalogue</a></div>
        ${tools||'<p>No tools currently listed.</p>'}</div>`;
    } else if (page==='create') {
      content=title('New business','You’ll be the first owner. Invite staff from the Team page.')+
        `<form data-task="business" class="panel">${field('Business name','name','text','organization')}<button>Create workspace</button></form>`;
    } else if (page==='team') content=await team();
    else if (page==='security') content=await security();
    else if (page==='audit') content=await events(false);
    else if (page==='platform') {
      try { content=await events(true); } catch(e) {
        if (e.message!=='STEP_UP_REQUIRED') throw e;
        content=title('Platform access','Open the confirmation email in this browser within five minutes.')+action('challenge','Send confirmation','');
      }
    } else content=await notes();
    return layout(content,keys);
  }
  function forget() {link=null;token=null;}
  async function render(message) {
    header.innerHTML=state.user?action('logout','Sign out','secondary'):home;
    app.innerHTML=await view();
    operations.update();
    app.inert=false;
    app.focus({preventScroll:true});
    tell(message);
  }
  async function refresh(message) {
    state=await api('/session');
    if(state.user&&state.portal&&openRelationships) {
      if(state.businessId) {
        await post('/workspaces/switch',{businessId:null});
        state=await api('/session');
        changes?.postMessage('workspace');
      }
      page='relationships';
      openRelationships=false;
    }
    if (state.storefront && state.user && !link && ['/login','/register','/account'].includes(location.pathname))
      history.replaceState(null,'','/dashboard');
    await render(message);
  }
  async function select(id) {
    care.reset();portal.reset();
    await post('/workspaces/switch',{businessId:id||null});
    changes?.postMessage('workspace');
    before='';
    page='notes';
    await refresh();
  }
  async function submit(form) {
    const task=form.dataset.task;
    const id=form.dataset.id;
    const data=Object.fromEntries(new FormData(form));
    if(task.startsWith('care-')) return care.submit(task,id,data);
    if(task==='portal') {
      if(form.dataset.op!=='claim') return portal.submit(form);
      await post('/customer-links/claim',{token,consent:data.consent==='yes'});
      forget();
      openRelationships=true;
      return refresh('Customer account linked.');
    }
    if(task==='ops') return operations.submit(form);
    if(task.startsWith('annual-')) return annualSubmit(task.slice(7),data);
    if (task==='login') {
      await post('/auth/login',data);
      changes?.postMessage('account');
      page='dashboard';
      return refresh();
    }
    if (task==='register'||task==='recover') {
      await post('/auth/'+task,data);
      page='login';
      return render('Check your email for next steps.');
    }
    if (task==='verify'||task==='reset') {
      await post('/auth/'+task,{...data,token});
      changes?.postMessage('account');
      forget();
      page='login';
      return refresh(task==='verify'?'Email verified. Sign in to continue.':'Password changed. Sign in again.');
    }
    if (task==='business') return select((await post('/businesses',data)).id);
    if (task==='invite') {
      await post(scope+'/invitations',data);
      return refresh('Invitation sent. It expires in 48 hours.');
    }
    if (task==='role') {
      if (!confirm('Change this member’s role to '+data.role+'? Owners can manage the entire team and export data.')) return;
      await api(scope+'/members/'+id,'PATCH',data);
    } else if (task==='note') await post(scope+'/notes',data);
    else if (task==='comment') await post(scope+'/notes/'+id+'/comments',data);
    else if (task==='edit') await api(scope+'/notes/'+id,'PATCH',data);
    before='';
    await refresh();
  }
  async function click(task,id,button) {
    if(task.startsWith('care-')) return care.click(task,id);
    if(task.startsWith('portal-')) return portal.click(task.slice(7),id,button);
    if(task.startsWith('ops-')) return operations.click(task,id,button);
    if(task==='choose') return select(id);
    if (task==='logout') {
      await post('/auth/logout');
      targetBusiness='';
      care.reset();portal.reset();
      changes?.postMessage('account');
      page='login';
      before='';
      return refresh();
    }
    if (task==='join') {
      const joined=await post('/invitations/accept',{token});
      forget();
      return select(joined.id);
    }
    if (task==='elevate') {
      await post('/platform/confirm',{token});
      forget();
      if(state.storefront && state.user.platformRole!=='admin') return location.replace('/admin');
      page='platform';
    } else if (task==='challenge') {
      await post('/platform/challenge');
      return tell('Check your email and open the confirmation in this browser.');
    } else if (task==='export') {
      const items=[];
      let cursor;
      do {
        const batch=await api(scope+'/export'+(cursor?'?before='+cursor:''));
        items.push(...batch.items);
        cursor=batch.nextBefore;
      } while (cursor);
      const a=document.createElement('a');
      a.href=URL.createObjectURL(new Blob([JSON.stringify(items,null,2)],{type:'application/json'}));
      a.download='creatarsh-notes.json';
      a.click();
      setTimeout(()=>URL.revokeObjectURL(a.href),1000);
      return;
    } else if (['revoke','cancel','end','remove'].includes(task)) {
      if (!confirm('Confirm this action? It takes effect immediately.')) return;
      const root={revoke:scope+'/members/',cancel:scope+'/invitations/',end:'/sessions/',remove:scope+'/notes/'};
      await api(root[task]+id,'DELETE');
    } else {
      if (task==='login'||task==='dismiss') forget();
      if (!state?.user && ['login','register','recover'].includes(task)) {page=task;return render();}
      if (task!=='older') page=task;
      before=task==='older'?id:'';
    }
    await refresh();
  }
  async function run(fn) {
    if (busy) return;
    busy=true;
    tell();
    app.inert=header.inert=true;
    try {await fn();} catch(e) {
      const code=e.message;
      if (['SIGN_IN_REQUIRED','CSRF_REQUIRED','WORKSPACE_MISMATCH','ACCESS_DENIED'].includes(code)) {
        app.replaceChildren();
        page='notes';
        try {await refresh();} catch {app.innerHTML=action('retry','Reload workspace','secondary');}
      } else if (!errors[code] || !app.querySelector('button')) {
        app.innerHTML=action('retry','Reload workspace','secondary');
      }
      tell(errors[code]||'Could not complete the request. Check your connection and reload.',true);
    } finally {busy=false;app.inert=header.inert=false;}
  }
  document.addEventListener('click',e=>{
    const button=e.target.closest('[data-action]');
    if (button) run(()=>click(button.dataset.action,button.dataset.id,button));
  });
  app.addEventListener('submit',e=>{e.preventDefault();run(()=>submit(e.target));});
  app.addEventListener('change',e=>{if (e.target.id==='switch') run(()=>select(e.target.value));});
  if (changes) changes.onmessage=()=>{
    if (!state?.user || link) return;
    app.replaceChildren();
    location.reload();
  };
  window.addEventListener('hashchange',()=>{if (location.hash&&location.hash!=='#app') location.reload();});
  window.addEventListener('pageshow',e=>{if (e.persisted) location.reload();});
  run(()=>refresh());
})();
