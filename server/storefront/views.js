'use strict';
const {ensure}=require('../identity/validation');
const {pathFor,pathsFor,prefixes,tools}=require('./schema');
const {scene}=require('../corporate/art');
const canonical='https://creatarsh.in';
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const names={products:'Product',industries:'Industry',tools:'Tool',plans:'Plan',pages:'Page',policies:'Policy'};
const icons={
  arrow:'M4 12h16m-6-6 6 6-6 6',open:'M5 19 19 5M6 5h13v13',
  search:'M18 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0M16 16l5 5',
  file:'M5 2h10l5 5v15H5zM14 2v6h6M9 12h7m-7 4h5',
  store:'M4 11v10h16V11M2 10l3-7h14l3 7q-2 5-5 1-2 4-5 0-3 4-5 0-3 4-5-1M9 21v-6h6v6',
  case:'M3 7h18v13H3zM8 7V4h8v3M3 11q9 5 18 0M12 12v4',
  grid:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
  menu:'M3 6h18M3 12h18M3 18h18',user:'M16 8a4 4 0 1 1-8 0 4 4 0 0 1 8 0M4 21a8 7 0 0 1 16 0'
};
function icon(name) {
  return `<svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="${icons[name]}"/></svg>`;
}
function layout(title,description,url,body,preview=false) {
  const meta=url&&!preview?`<link rel="canonical" href="${canonical+esc(url)}"><meta property="og:url" content="${canonical+esc(url)}">`:'';
  return `<!doctype html><html lang="en"><head><meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${esc(title)}</title><meta name="description" content="${esc(description)}">
  <meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(description)}">
  ${meta}${!url||preview||url==='/search'?'<meta name="robots" content="noindex, nofollow">':''}
  <link rel="icon" href="/assets/creatarsh-logo.png"><link rel="stylesheet" href="/css/foundation.css">
  <link rel="stylesheet" href="/css/storefront.css"><link rel="stylesheet" href="/css/glass.css"><script src="/js/glass.js" defer></script><script src="/js/storefront.js" defer></script></head>
  <body class="storefront">${body}</body></html>`;
}
function price(item) {
  if (item.price!=='Annual INR') return esc(item.price);
  const amount=new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR'}).format(item.paise/100);
  return amount+' / year';
}
const words=text=>text.split(/\n{2,}/).map(s=>/^\d+\. /.test(s)?`<h2>${esc(s)}</h2>`:`<p>${esc(s)}</p>`).join('');
function render(data,url,query='',preview=0) {
  const {home}=data;
  const pages=new Set(pathsFor(data));
  const previewUrl='/admin/preview/'+preview;
  const href=path=>esc(preview && pages.has(path)?previewUrl+'?path='+encodeURIComponent(path):path);
  const cta=(item,style='')=>`<a href="${href(item.path)}" class="button ${style}">${esc(item.label)}${icon('arrow')}</a>`;
  const image=(key,style='')=>{
    const m=data.media.find(m=>m.slug===key);
    return m?`<img class="picture ${style}" src="${preview?previewUrl:''}/media/${esc(m.slug)}" alt="${esc(m.alt)}">`:'';
  };
  const catalog=Object.keys(prefixes).flatMap(key=>data[key].map(item=>({key,item,path:pathFor(key,item)})));
  const card=({key,item,path})=>{
    const symbol=(item.slug.includes('resume')?'file':item.slug.includes('retail')?'store':item.slug.includes('service')?'case':'grid');
    return `<a class="tile" href="${href(path)}"><div class="flex">
      <span class="glyph">${icon(symbol)}</span><span class="circle">${icon('open')}</span></div>
      ${image(item.media)}<span class="kicker">${names[key]}</span><h3>${esc(item.title)}</h3>
      ${key==='plans'?`<strong class="price">${price(item)}</strong>`:''}
      <p>${esc(item.summary)}</p></a>`;
  };
  const grid=items=>items.length?`<div class="tiles">${items.map(card).join('')}</div>`:
    '<p class="empty">There are no published entries here yet.</p>';
  const collection=key=>catalog.filter(entry=>entry.key===key);
  const sections=data.sections.filter(s=>s.placement===url).map(s=>`<section class="feature">
    ${image(s.media)}<div><h2>${esc(s.title)}</h2>${words(s.body)}</div>${cta(s)}</section>`).join('');
  const header=`<a class="skip" href="#main">Skip to content</a>
    ${preview?`<div class="preview">Private preview · Revision ${preview} · <a href="/admin">Return to editor</a></div>`:''}
    ${data.banners.map(b=>`<div class="banner">${esc(b.title)} <a href="${href(b.path)}">${esc(b.label)}</a></div>`).join('')}
    <header class="mast"><div class="shell flex"><a class="brand" href="${href('/')}"><img width="38" height="38" alt="" src="/assets/creatarsh-logo.png">CREATARSH</a>
    <nav id="primary" aria-label="Main">${data.navigation.map(n=>`<a href="${href(n.path)}" ${url===n.path?'aria-current="page"':''}>${esc(n.label)}</a>`).join('')}
    ${preview?'':'<a href="/services">Services</a>'}
    ${pages.has('/pages/about')&&!data.navigation.some(n=>n.path==='/pages/about')?`<a href="${href('/pages/about')}">About</a>`:''}</nav>
    <div class="cluster"><a class="icon" href="${href('/search')}" aria-label="Search">${icon('search')}</a>
    <a class="account" aria-label="My account" href="/dashboard">${icon('user')}<span>My account</span></a>
    <button class="icon menu" aria-label="Toggle navigation" aria-controls="primary" aria-expanded="false">${icon('menu')}</button></div>
    </div></header>`;
  const footer=`<footer><div class="shell"><div class="flex"><div><strong>CREATARSH</strong><p>${esc(home.footer)}</p></div>
    <nav aria-label="More"><a href="${href('/contact')}">${esc(home.contactLabel)}</a>${collection('pages').map(({item,path})=>`<a href="${href(path)}">${esc(item.title)}</a>`).join('')}</nav></div>
    <nav class="policies" aria-label="Policies">${collection('policies').map(({item,path})=>`<a href="${href(path)}">${esc(item.title)}</a>`).join('')}</nav></div></footer>`;
  let content,meta;
  if (url==='/') {
    meta=home;
    content=`<section class="hero"><div class="hero-copy"><span class="kicker">${esc(home.eyebrow)}</span>
      <h1>${esc(home.title)} <span>${esc(home.accent)}</span></h1><p>${esc(home.summary)}</p>
      <div class="cluster">${cta(home)}<a class="button light" href="${href(home.secondaryPath)}">${esc(home.secondaryLabel)}</a></div></div>
      ${image(home.media,'hero-art')||scene}</section>
      <section class="featured"><div class="flex"><h2>${esc(home.featured)}</h2><a class="more" href="${href('/products')}">${esc(home.allLabel)} ${icon('arrow')}</a></div>
      ${grid(collection('products').slice(0,3))}</section>`;
  } else if (data.headings.some(h=>h.path===url)) {
    meta=data.headings.find(h=>h.path===url);
    content=`<div class="intro"><a class="kicker" href="${href('/')}">Creatarsh</a><h1>${esc(meta.title)}</h1><p>${esc(meta.summary)}</p></div>`;
    if (url==='/search') {
      ensure(typeof query==='string' && query.length<=100);
      const q=query.trim().toLowerCase();
      const found=catalog.filter(({item})=>[item.title,item.summary,item.body].join(' ').toLowerCase().includes(q));
      content+=`<form class="search" action="${preview?previewUrl:'/search'}">
        ${preview?'<input type="hidden" name="path" value="/search">':''}
        <input aria-label="Search catalogue" type="search" name="q" maxlength="100" placeholder="Search by name or keyword" value="${esc(query)}">
        <button class="button">Search</button></form>
        <h2>${q?found.length+' results':'All entries'}</h2>${found.length?grid(found):'<p class="empty">No matches. Try a different keyword.</p>'}`;
    } else if (url==='/contact') {
      content+=preview?'<p>Enquiries are disabled in preview.</p>':`<form method="post" action="/api/public/leads" id="enquiry" class="form panel">
        <label>Name<input name="name" autocomplete="name" required maxlength="80"></label>
        <label>Email<input type="email" name="email" autocomplete="email" required maxlength="254"></label>
        <label>How can we help?<textarea name="requirements" rows="5" maxlength="1500" required></textarea></label>
        <button class="button">Send enquiry</button><p role="status"></p></form>`;
    } else content+=grid(catalog.filter(e=>'/'+prefixes[e.key]===url));
  } else {
    const {key,item}=ensure(catalog.find(e=>e.path===url),404,'NOT_FOUND');
    meta=item;
    const back=['policies','pages'].includes(key)?'/':'/'+prefixes[key];
    content=`<article class="detail"><a class="kicker" href="${href(back)}">${names[key]}</a>
      <h1>${esc(item.title)}</h1><p class="lead">${esc(item.summary)}</p>${image(item.media)}
      ${key==='plans'?`<strong class="price">${price(item)}</strong>`:''}
      ${words(item.body)}
      ${key==='tools'?cta({path:tools[item.launcher],label:'Open '+item.title}):item.path?cta(item):''}</article>`;
    const related=catalog.filter(e=>key==='industries'?e.item.industry===item.slug:
      key==='products'?e.item.product===item.slug:key==='plans'?e.key==='products'&&e.item.slug===item.product:false);
    if(related.length) content+='<h2>Related entries</h2>'+grid(related);
  }
  return layout(meta.seoTitle||meta.title+' · Creatarsh',meta.seoDescription||meta.summary,url,
    header+'<main class="shell" id="main" tabindex="-1">'+content+sections+'</main>'+footer,preview);
}
module.exports={render,layout,canonical};
