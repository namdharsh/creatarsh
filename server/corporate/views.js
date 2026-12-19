'use strict';
const fs=require('node:fs');
const path=require('node:path');
const {icon,scene}=require('./art');
const template=fs.readFileSync(path.join(__dirname,'template.html'),'utf8');
const demo=fs.readFileSync(path.join(__dirname,'demo.html'),'utf8');
const origin='https://creatarsh.in';
const text=v=>typeof v==='string'?v.trim():'';
const esc=v=>text(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const array=a=>Array.isArray(a)?a:[];
const oldLinks={home:'',ecosystem:'ecosystem',about:'about',capabilities:'services',products:'products',contact:'contact',principles:'about'};
function link(value,fallback='/contact'){
  const raw=text(value);
  if(!raw||raw==='#'||/[\s\\]/.test(raw)||raw.startsWith('//')) return fallback;
  try{
    const url=new URL(raw,origin);
    if(url.protocol!=='https:'||url.username||url.password||url.hostname.endsWith('.creatarsh.in')||url.hostname.endsWith('.')) return fallback;
    if(url.origin!==origin) return url.hostname==='creatarsh.in'?fallback:url.href;
    if(url.pathname.startsWith('//')) return fallback;
    const key=url.hash.slice(1);
    if(url.pathname==='/'&&/^division-[a-z0-9-]+$/.test(key)) return '/ecosystem#'+key;
    if(url.pathname==='/'&&Object.hasOwn(oldLinks,key)) return '/'+oldLinks[key];
    return url.pathname+url.search+url.hash;
  } catch {return fallback;}
}
const action=(url,label,style='',glyph='arrow')=>`<a class="button ${style}" href="${esc(url)}">${esc(label)}${glyph?icon(glyph):''}</a>`;
const tag=label=>`<span class="section-tag">${esc(label)}</span>`;
const mark=(symbol,tone)=>`<span class="glass-icon tone-${tone}">${icon(symbol)}</span>`;
const more=(url,label)=>`<a class="see-all" href="${esc(url)}">${esc(label)}${icon('arrow')}</a>`;
const empty=label=>`<p class="empty-state">${esc(label)}</p>`;
function serviceIcon(name) {
  const t=name.toLowerCase();
  if(/app |mobile/.test(t)) return ['app','purple'];
  if(/ui|ux|interface/.test(t)) return ['pen','apricot'];
  if(/brand|graphic/.test(t)) return ['star','rose'];
  if(/commerce|shop/.test(t)) return ['bag','aqua'];
  if(/custom|software|system/.test(t)) return ['cube','blue'];
  return ['code','green'];
}
function serviceCards(rows){
  if(!rows.length) return empty('No services are currently listed.');
  return rows.map(row=>`<a class="glass-card service-card reveal" href="/services/${row.slug}">
    <div class="card-top">${mark(...serviceIcon(row.title))}${icon('up')}</div>
    <h3>${esc(row.title)}</h3><p>${esc(row.description)}</p></a>`).join('');
}
function panelList(rows,kind){
  if(!rows.length) return empty('There are no published entries yet.');
  return `<div class="collection">${rows.map((row,i)=>{
    const glyph=/music|shomic/i.test(row.title)?'music':/rhn|commerce/i.test(row.title)?'bag':/tools/i.test(row.title)?'page':'layers';
    return `<a class="glass-card product-card reveal" href="/${kind}/${row.slug}">
      <div class="graphic tone-${['green','blue','purple','apricot'][i%4]}">${mark(glyph,'inherit')}</div>
      <div class="card-text"><div class="card-top">${tag(row.category||'Project')}${icon('up')}</div>
      <h3>${esc(row.title)}</h3><p>${esc(row.description)}</p>
      ${row.status?`<span class="availability">${esc(row.status)}</span>`:''}</div></a>`;
  }).join('')}</div>`;
}
function heading(title,highlight,description,label='Creatarsh'){
  return `<div class="page-heading">${tag(label)}<h1>${esc(title)} <em>${esc(highlight)}</em></h1>
    <p>${esc(description)}</p></div>`;
}
const features=rows=>`<div class="feature-list">${rows.filter(item=>item?.title).map((item,i)=>`<article class="glass-card reveal"><span class="ordinal">${String(i+1).padStart(2,'0')}</span><h3>${esc(item.title)}</h3><p>${esc(item.description)}</p></article>`).join('')}</div>`;
function preview(){
  return `<section class="wrap showcase reveal" id="workspace-preview"><div>${tag('Interactive preview')}
    <h2>Inside the <em>workspace.</em></h2><p>Switch between sales, stock and customers to see how a small studio can keep track of a week’s work.</p>
    ${action('/contact?topic=demo','Request a demo','','up')}</div>${demo}</section>`;
}
function home(data) {
  const {site,visible,products,services}=data;
  const lines=text(site.heroTitle).split(/\n/).filter(Boolean);
  const accent=lines.length>1?lines.pop():'';
  const main=lines.map(esc).join('<br>');
  const long=lines.some(l=>l.length>18)||accent.length>22;
  return `<section class="wrap main-hero">
    <div class="hero-copy"><p class="studio-label"><i></i>${esc(site.heroEyebrow||'Digital product studio')}</p>
      <h1 class="${long?'compact':''}">${main||'Creatarsh'}${accent?`<em>${esc(accent)}</em>`:''}</h1>
      <p class="hero-description">${esc(site.heroText)}</p>
      <div class="actions">${action(link(site.heroCtaUrl,'/services'),site.heroCtaLabel||'Explore services')}
        ${visible('products')?action('/products','View products','light','grid'):action('/tools','Browse tools','light','grid')}</div>
    </div>${scene}</section>
    <section class="wrap home-section" id="services">
      <div class="heading-row"><div>${tag('What we do')}<h2>Our services</h2></div>${more('/services','View all services')}</div>
      <div class="service-grid">${serviceCards(services.slice(0,4))}</div></section>
    ${visible('products')?`<section class="wrap home-section"><div class="heading-row"><div>${tag('What we build')}<h2>${esc(site.productsTitle||'Our products')}</h2></div>${more('/products','View all products')}</div>${panelList(products.slice(0,3),'products')}</section>`:''}
    ${visible('capabilities')?preview():''}`;
}
function contact(site,topic) {
  const topicMap={demo:'I’d like to request a demo of the business workspace.',quote:'I’d like a quotation for '};
  return `<section class="contact-layout">
    <div>${heading(site.contactTitle||'Let’s',site.contactTitle?'':'talk.',site.contactText||'Tell us about your project, ask for a demo or get a quote for your business.','Get in touch')}
      ${/^[\w.+-]+@[\w.-]+\.[a-z]+$/i.test(text(site.email))?more('mailto:'+site.email,site.email):''}
      ${more('/faq','Frequently asked questions')}</div>
    <form class="glass-card form" id="contactForm" method="post" action="/api/public/leads">
      <label>Your name<input name="name" autocomplete="name" required maxlength="80"></label>
      <label>Email address<input name="email" type="email" autocomplete="email" required maxlength="254"></label>
      <label>Company (optional)<input name="company" maxlength="120" autocomplete="organization"></label>
      <label>Your message<textarea name="requirements" rows="4" required maxlength="4000">${Object.hasOwn(topicMap,topic)?topicMap[topic]:''}</textarea></label>
      <button class="button" type="submit">Send enquiry ${icon('arrow')}</button>
      <p id="formMessage" role="status"></p></form></section>`;
}
function inner(data,url,topic,config) {
  const {site,visible,services,products,projects,questions,areas,details}=data;
  const entry=details.get(url);
  if(entry){
    const kind=url.split('/')[1];
    const others=(kind==='services'?services:kind==='products'?products:projects).filter(r=>r!==entry).slice(0,3);
    const customerLink=link(entry.url||entry.projectUrl,'');
    const items=[...array(entry.features),...array(entry.technologies),...array(entry.results)].filter(text);
    const displayLink=customerLink&&!['/products','/services','/contact',url].includes(customerLink);
    const symbol=kind==='services'?serviceIcon(entry.title):['layers','green'];
    return [entry.title,`<div class="detail-head">${mark(...symbol)}<a href="/${kind}">← Back to ${kind}</a></div>
      ${heading(entry.title,'',entry.description,entry.category||kind)}
      ${entry.status?`<p class="availability">${esc(entry.status)}</p>`:''}
      ${items.length?`<ul class="highlights">${items.map(x=>`<li>${icon('check')}${esc(x)}</li>`).join('')}</ul>`:''}
      <div class="actions">${action('/contact','Discuss this '+(kind==='services'?'service':'project'))}
      ${displayLink?action(customerLink,'Visit website','light','up'):''}</div>
      ${kind==='products'&&entry.slug==='business-systems'&&visible('capabilities')?preview():''}
      ${others.length?`<div class="related"><h2>More ${kind}</h2>${kind==='services'?`<div class="service-grid">${serviceCards(others)}</div>`:panelList(others,kind)}</div>`:''}`];
  }
  if(url==='/services') return ['Services',heading('Our','services.','From the first wireframe to a live website, choose the help you need for your next project.','What we do')+
    `<div class="service-grid">${serviceCards(services)}</div>`];
  if(url==='/products') return ['Products',heading(site.productsTitle||'Our',site.productsTitle?'':'products.',site.productsText||'Explore the software and tools we’re building, and see what’s available today.','What we build')+panelList(products,'products')];
  if(url==='/portfolio') return ['Portfolio',heading('Selected','work.',config.staticContact?'Explore our industry concepts. These are demonstration projects.':'A look at projects published by our studio.')+panelList(projects,'portfolio')];
  if(url==='/tools') return ['Tools',heading('Personal','tools.','Practical tools you can use directly in your browser.')+(data.resume?`<section class="tool-banner glass-card">
    ${mark('page','green')}<div><h2>Resume Studio</h2><p>Choose from 100 templates, enter your details and save a PDF. Your draft stays in this browser.</p></div>
    ${action('/tools/resume/templates.html','Open Resume Studio','','up')}</section>`:empty('No tools are currently published.'))];
  if(url==='/about') return ['About',`<section class="about-hero">${heading('About','Creatarsh.',site.aboutText,'Who we are')}${scene}</section>
    ${site.valueIntro&&visible('intro')?`<h2>${esc(site.valueIntro)}</h2>`:''}
    ${visible('principles')?`<h2>${esc(site.principlesTitle||'Our principles')}</h2>${features(array(site.principles))}`:''}
    ${visible('ecosystem')?more('/ecosystem','Explore the ecosystem'):''}`];
  if(url==='/ecosystem') return ['Ecosystem',heading(site.ecosystemTitle||'Our',site.ecosystemTitle?'':'ecosystem.',site.ecosystemText||'Meet the different areas of work at Creatarsh.')+
    `<div class="service-grid">${areas.map((row,i)=>`<a class="glass-card service-card reveal" id="division-${row.slug}" href="${esc(link(row.url))}">
    <div class="card-top">${mark(['page','grid','code','star','bag','pen'][i%6],'green')}${icon('up')}</div>
    <h3>${esc(row.title)}</h3><p>${esc(row.description)}</p></a>`).join('')}</div>
    ${visible('capabilities')&&array(site.capabilities).length?`<div class="related"><h2>${esc(site.capabilitiesTitle||'Capabilities')}</h2><p>${esc(site.capabilitiesText)}</p>${features(site.capabilities)}</div>`:''}
    ${visible('roadmap')&&(site.roadmapTitle||site.roadmapText)?`<div class="related"><h2>${esc(site.roadmapTitle||'Roadmap')}</h2><p>${esc(site.roadmapText)}</p></div>`:''}`];
  if(url==='/pricing') return ['Pricing',heading(site.pricingTitle||'Pricing','',site.pricingText||'Try a personal tool for free or request a quote for your business.')+
    `<div class="price-grid">${data.resume?`<article class="glass-card">${tag('Personal')}<h2>Free</h2><p>Create, edit and export your resume with Resume Studio.</p>${more('/tools','Explore tools')}</article>`:''}
    <article class="glass-card">${tag('Business')}<h2>Annual quote</h2><p>Request a free demo and agree on a scope. Custom implementation starts after verified annual purchase. Work within scope has no separate development fee.</p>${more('/contact?topic=quote','Request a quote')}</article></div>`];
  if(url==='/faq') return ['FAQ',heading('Common','questions.','Learn about our tools, demos and business software.')+
    (!questions.length?empty('No questions are currently published.'):`<div class="faq">${questions.map(q=>`<details class="glass-card"><summary>${esc(q.question)}</summary><p>${esc(q.answer)}</p></details>`).join('')}</div>`)];
  if(url==='/contact'&&config.staticContact) {
    const {email,phone}=config.staticContact;
    return ['Contact',heading('Let’s','talk.','Tell us about your project, request a demo or ask for a quotation.','Get in touch')+
      `<div class="price-grid"><article class="glass-card">${tag('Email')}<h2>Write to us</h2>
      ${more('mailto:'+email,email)}</article><article class="glass-card">${tag('Phone')}<h2>Call the team</h2>
      ${more('tel:'+phone,phone)}</article></div>${more('/faq','Frequently asked questions')}`];
  }
  if(url==='/contact') return ['Contact',contact(site,topic)];
  return ['Page unavailable',heading('Page','unavailable.','Check the address or browse our services.')+action('/services','Browse services')];
}

function theme(settings={}) {
  const colors=['accent','secondary','surface','background','text'].filter(k=>/^#[\da-f]{6}([\da-f]{2})?$/i.test(text(settings[k])));
  const css=colors.map(k=>'--cms-'+k+':'+text(settings[k]));
  if(Number.isFinite(settings.glassBlur)) css.push('--blur:'+Math.max(0,Math.min(40,settings.glassBlur))+'px');
  return css.length?'style="'+css.join(';')+'"':'';
}
function render(data,url,config,topic=''){
  const {site,nav,paths,visible}=data;
  const valid=paths.includes(url);
  const isHome=url==='/';
  const [label,body]=isHome?['Creatarsh',home(data)]:inner(data,valid?url:'',topic,config);
  const page=isHome?'homepage':valid?url.split('/')[1]:'missing';
  const title=isHome?site.seo?.title||'Creatarsh — Design & Development Studio':label+' · Creatarsh';
  const description=isHome?site.seo?.description||site.heroText:data.details.get(url)?.description||label+' at Creatarsh. Explore our digital products, tools and services.';
  const logo=link(site.logoUrl,'/assets/creatarsh-logo.png');
  const brand=`<a class="brand" href="/" aria-label="Creatarsh home"><img class="brand-logo" alt="" width="40" height="40" src="${esc(logo)}">CREATARSH</a>`;
  const configured=array(site.navigation).filter(n=>n&&text(n.label)&&text(n.url));
  const oldNav=configured.map(n=>n.url).join('|')==='#ecosystem|#capabilities|#products|#about|#contact';
  const items=configured.length&&!oldNav&&!config.storefrontEnabled?configured.map(n=>[n.label,link(n.url)]):nav;
  const available=path=>config.storefrontEnabled&&path==='/products'||!['/products','/ecosystem'].includes(path)||paths.includes(path);
  const navigation=items.filter(([,path])=>path!=='/contact'&&available(path)).map(([name,path])=>
    `<a href="${esc(path)}" ${url===path||url.startsWith(path+'/')?'aria-current="page"':''}>${esc(name)}</a>`).join('');
  const account=config.identityEnabled?`<a href="/workspace" class="workspace-link" aria-label="Workspace">${icon('person')}<span>Workspace</span></a>`:'';
  const group=(name,items)=>`<div><h2>${name}</h2>${items.filter(([,path])=>available(path)).map(([label,path])=>`<a href="${path}">${label}</a>`).join('')}</div>`;
  const links=group('Explore',[...nav.slice(1,4),['Pricing','/pricing']])+group('Company',[
    ['About','/about'],['Ecosystem','/ecosystem'],...(data.projects.length?[['Portfolio','/portfolio']]:[]),['FAQ','/faq'],['Contact','/contact']]);
  const cta=valid&&visible('contact')&&!['contact','pricing'].includes(page)?`<section class="wrap end-panel reveal"><div>${tag('Get in touch')}
    <h2>${esc(site.contactTitle||'Have a project in mind?')}</h2></div>${action('/contact','Let’s talk','','up')}</section>`:'';
  const values={title:esc(title),description:esc(description),page,brand,account,navigation,links,
    contactLabel:esc(items.find(([,path])=>path==='/contact')?.[0]||'Get in touch'),open:icon('up'),theme:theme(site.theme||{}),year:new Date().getFullYear(),footer:esc(site.footerText),
    content:(isHome?body:`<div class="wrap inner">${body}</div>`)+cta,
    announcement:site.announcement?`<p class="announcement">${esc(site.announcement)}</p>`:'',
    canonical:valid?`<link rel="canonical" href="${origin+url}"><meta property="og:url" content="${origin+url}">`:'<meta name="robots" content="noindex">'};
  return template.replace(/\{\{(\w+)\}\}/g,(_,field)=>values[field]);
}
module.exports={render,link};
