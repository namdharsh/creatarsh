'use strict';
// Pre-render the same views for the existing customer/ static document root.
// Read only checked-in public copy. Never load .env or contact a database.
const fs=require('node:fs');
const path=require('node:path');
const {catalogue}=require('../server/corporate/catalogue');
const {render}=require('../server/corporate/views');
const base=path.join(__dirname,'../customer');
const legacy=name=>fs.readFileSync(path.join(__dirname,'../server/legacy',name+'.html'),'utf8');
const original=legacy('contact');
const email=original.match(/href="mailto:([\w.+-]+@[\w.-]+)"/i)?.[1];
const phone=original.match(/href="tel:(\+?\d+)"/)?.[1];
if(!email||!phone) throw Error('Review the existing public contact links');
const config={staticContact:{email,phone}};
const projects=Array.from(legacy('concepts').matchAll(/href="\/portfolio\/([a-z0-9-]+)"[^]*?<span>([^<]+)<\/span><h2>([^<]+)<\/h2><p>([^<]+)<\/p>/g),
  ([,slug,category,title,description])=>({slug,category,title,description,status:'Design concept'}));
if(!projects.length||projects.some(p=>!fs.existsSync(path.join(base,'portfolio',p.slug,'index.html'))))
  throw Error('Review portfolio links');
const data=catalogue({projects});
const check=process.argv.includes('--check');
let count=0;
function output(relative,content){
  const file=path.join(base,relative);
  if(check){
    if(fs.readFileSync(file,'utf8')!==content) throw Error('Refresh '+relative+' with npm run render:public');
  }else{
    fs.mkdirSync(path.dirname(file),{recursive:true});
    fs.writeFileSync(file,content);
  }
  count++;
}
const urls=data.paths.filter(url=>!url.startsWith('/portfolio/'));
for(const url of urls){
  const html=render(data,url,config).replace(/[ \t]+$/gm,'');
  if(!html.includes('<h1')||/{{\w+}}/.test(html)) throw Error('Invalid page '+url);
  if(url==='/') output('index.html',html);
  else if(['/tools','/portfolio','/products','/services'].includes(url)||url.slice(1).includes('/')){
    output(url.slice(1)+'/index.html',html);
    if(['/services','/products'].includes(url)) output(url.slice(1)+'.html',html);
  }else output(url.slice(1)+'.html',html);
}
output('sitemap.xml','<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'+
  data.paths.map(p=>'  <url><loc>https://creatarsh.in'+p+'</loc></url>').join('\n')+'\n</urlset>\n');
console.log((check?'Checked ':'Rendered ')+count+' public files including sitemap');
