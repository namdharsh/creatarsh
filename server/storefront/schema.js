'use strict';
const {ensure,fields}=require('../identity/validation');
const listings=['products','industries','tools','pricing'];
const prefixes={products:'products',industries:'industries',tools:'tools',plans:'pricing',pages:'pages',policies:'legal'};
const fixed=['/',...listings.map(key=>'/'+key),'/contact','/search'];
const tools=Object.freeze({resume:'/tools/resume/templates.html'});
const assets=['creatarsh-logo.png','creatarsh-logo.jpg'];
const field=(label,max=80,extra={})=>({label,max,...extra});
const optional=(label,max=80)=>field(label,max,{optional:true});
const choice=(label,options)=>field(label,80,{options});
const block=(label,max=1500)=>field(label,max,{multiline:true});
const title=field('Title',100), summary=field('Summary',260);
const slug=field('Slug',52,{slug:true});
const media=optional('Image reference');
const seo={seoTitle:optional('SEO title',100),seoDescription:optional('SEO description',200)};
const cta={label:field('Link label',35),path:field('Destination path',110)};
const common={slug,title,summary,body:block('Body',8000),media,...seo};
const sets={
  home:{label:'Home & hero',single:true,fields:{eyebrow:field('Eyebrow',48),title,accent:field('Highlighted line',65),summary,...cta,secondaryLabel:field('Secondary link label',35),secondaryPath:field('Secondary destination',110),
    featured:field('Featured heading',70),allLabel:field('Collection link label',30),contactLabel:field('Footer contact label',32),media,footer:field('Footer text',170),...seo}},
  navigation:{label:'Navigation',max:6,fields:cta},
  banners:{label:'Banners',max:3,fields:{title,...cta}},
  headings:{label:'Page headings',fixed:true,fields:{path:choice('Route',fixed.slice(1)),title,summary,...seo}},
  sections:{label:'Sections',fields:{placement:field('Page path',110),title,body:block('Text'),media,...cta}},
  media:{label:'Media',fields:{slug,alt:field('Alternative text',180),source:field('Approved image filename',80)}},
  pages:{label:'Pages',fields:common},
  policies:{label:'Policies',fields:common},
  products:{label:'Products',fields:{...common,industry:optional('Industry slug'),...cta}},
  industries:{label:'Industries',fields:common},
  plans:{label:'Plans',fields:{...common,product:field('Product slug',52),price:choice('Display pricing',['Free','Annual quote','Annual INR']),paise:field('Annual price in paise',12,{integer:true,optional:true}),...cta}},
  tools:{label:'Tool registry',fields:{...common,launcher:choice('Installed tool',Object.keys(tools))}}
};
const pathFor=(key,item)=>'/'+prefixes[key]+'/'+item.slug;
const pathsFor=data=>[...fixed,...Object.keys(prefixes).flatMap(k=>data[k].map(i=>pathFor(k,i)))];
const filename=/^[a-f0-9]{64}\.(png|jpg|webp)$/;
function validate(data,config={}) {
  fields(data,Object.keys(sets));
  const check=(ok,at)=>ensure(ok,400,'INVALID_CONTENT_'+at);
  for (const [key,set] of Object.entries(sets)) {
    const rows=set.single?[data[key]]:data[key];
    check(Array.isArray(rows) && rows.length<=(set.max||50),key);
    const ids=new Set();
    for (const row of rows) {
      fields(row,Object.keys(set.fields));
      for (const [name,def] of Object.entries(set.fields)) {
        const val=row[name],at=key+'_'+name;
        if (def.integer) {
          check(val===null || (Number.isSafeInteger(val) && val>0 && val<1e12),at);
          continue;
        }
        if (def.optional && val==='') continue;
        check(typeof val==='string' && val.trim()===val && val.length>0 && val.length<=def.max,at);
        check(!/[<>\x00-\x09\x0b-\x1f\x7f\u202a-\u202e\u2066-\u2069]/u.test(val) &&
          !/(?:javascript|vbscript|data|file)\s*:|on\w+\s*=|url\s*\(/i.test(val),at);
        if (!def.multiline) check(!val.includes('\n'),at);
        if (def.options) check(def.options.includes(val),at);
        if (def.slug) check(/^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/.test(val),at);
      }
      const unique=row.slug||row.path;
      if (unique && !['banners','sections'].includes(key)) {
        check(!ids.has(unique),key+'_duplicate');
        ids.add(unique);
      }
    }
  }
  check(Buffer.byteLength(JSON.stringify(data))<=160*1024,'size');
  check(data.headings.length===fixed.length-1,'headings');
  check(data.navigation.length>0,'navigation');
  check(data.tools.every(t=>t.slug!=='resume') &&
    new Set(data.tools.map(t=>t.launcher)).size===data.tools.length,'tools');
  for(const item of data.media) check(assets.includes(item.source) ||
    (config.mediaOrigin && filename.test(item.source)),'media_source');
  const pages=pathsFor(data);
  const destinations=[...pages,'/dashboard','/login','/register','/workspace'];
  check(destinations.includes(data.home.secondaryPath),'home_secondaryPath');
  for (const [key,set] of Object.entries(sets)) {
    for (const row of set.single?[data[key]]:data[key]) {
      if (row.path) check(destinations.includes(row.path),key+'_path');
      if (row.placement) check(pages.includes(row.placement),key+'_placement');
      if (row.media) check(data.media.some(m=>m.slug===row.media),key+'_media');
      if (row.industry) check(data.industries.some(i=>i.slug===row.industry),key+'_industry');
      if (row.product) {
        check(data.products.some(p=>p.slug===row.product),'plans_product');
        check(row.price==='Annual INR'?row.paise!==null:row.paise===null,'plans_paise');
      }
    }
  }
  return data;
}
module.exports={sets,validate,pathsFor,pathFor,prefixes,listings,tools,assets,filename};
