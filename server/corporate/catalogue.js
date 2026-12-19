'use strict';

// Editorial content for an installation without a manager catalogue.
const services=[
  ['Web development','Websites and web apps that feel fast on every screen.',['Responsive websites','Web applications','API integration']],
  ['App development','Mobile experiences for your customers and your team.',['Android and iOS','App prototypes','Connected accounts']],
  ['UI/UX design','Clear interfaces, from the first wireframe to a working prototype.',['User journeys','Interactive prototypes','Design systems']],
  ['Custom software','Business systems built around your day-to-day work.',['Workflow design','Team permissions','Reporting']],
  ['E-commerce','Online stores with product catalogues, stock and order tracking.',['Product catalogues','Storefronts','Order management']],
  ['Branding & design','A visual identity that carries across your website, app and marketing.',['Logo design','Brand guidelines','Digital assets']]
].map(([title,description,features])=>({title,description,features}));
const products=[
  {name:'Business Systems',category:'Business software',description:'Keep customer details, invoices, inventory and expenses together in one workspace.',status:'Pilot preview'},
  {name:'RHN Tools',category:'Commerce',description:'An online catalogue for hardware tools and sewing machine parts.',status:'Existing product'},
  {name:'SHOMIC',category:'Creative technology',description:'A music platform for creating, shaping and sharing music.',status:'In development'}
];
const divisions=[
  ['Tools','Utilities for everyday work, starting with Resume Studio.','/tools'],
  ['Platforms','Digital spaces for businesses and their customers.','/products'],
  ['Software','Tools for inventory, invoicing and customer relationships.','/services'],
  ['AI','Our explorations in assisted creation and productivity.','/products'],
  ['Commerce','Product catalogues and online stores.','/services'],
  ['Studio','Interface design, brand identity and digital media.','/services']
].map(([name,description,url])=>({name,description,url}));
const principles=[
  ['Useful first','We start with a real task, like preparing a resume or reconciling a sale.'],
  ['Designed together','We look at how the parts of a product work together, from a mobile screen to a team dashboard.'],
  ['Built to evolve','We test assumptions with prototypes and use feedback to guide the next release.']
].map(([title,description])=>({title,description}));
const faqs=[
  ['Can I try a tool without an account?','Yes. Resume Studio runs in your browser. You can edit a resume and print it or save it as a PDF.'],
  ['How do I request a demo?','Use the contact form to describe what you want to do. You can ask for a demo and a quotation before deciding.'],
  ['How does custom business software work?','We agree on the scope and annual plan first. Implementation begins after verified purchase, with no separate development fee for the agreed scope. New requirements need a separate agreement.']
].map(([question,answer])=>({question,answer}));
const defaults={
  heroTitle:'We build digital\nexperiences.',heroEyebrow:'Digital product studio',
  heroText:'We design and develop websites, apps and custom software for businesses, alongside tools for everyday work.',
  footerText:'Websites, apps, business software and personal tools.',
  aboutText:'We’re a design and development studio building digital products for people and businesses. We work on both sides of the screen, from the first interaction to the software that keeps a business running.',
  products,divisions,principles
};
const nav=[['Home','/'],['Services','/services'],['Products','/products'],['Tools','/tools'],['About','/about']];
const slug=value=>String(value||'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,80);
function entries(rows,key) {
  const used=new Set();
  return (Array.isArray(rows)?rows:[]).filter(x=>x&&typeof x[key]==='string'&&x[key].trim()).map((row,i)=>{
    const base=slug(row.slug)||slug(row[key])||'entry-'+(i+1);
    let handle=base,suffix=1;
    while(used.has(handle)) handle=base+'-'+(++suffix);
    used.add(handle);
    return {...row,title:row[key],slug:handle};
  });
}
function catalogue(data={}) {
  const site={...defaults,...data.site};
  for(const key of ['heroTitle','heroText','heroEyebrow','aboutText','footerText']){
    if(typeof site[key]!=='string'||!site[key].trim()) site[key]=defaults[key];
  }
  const visible=key=>site.sectionVisibility?.[key]!==false;
  const areas=visible('ecosystem')?entries(site.divisions||[],'name'):[];
  const servicesList=entries(data.services??services,'title');
  const featured=entries(visible('products')?site.products||[]:[],'name');
  const projects=entries(data.projects||[],'title');
  const questions=data.faqs??faqs;
  const pages=['/','/services','/about','/tools','/pricing','/contact','/faq','/portfolio'];
  if(visible('products')) pages.push('/products');
  if(visible('ecosystem')) pages.push('/ecosystem');
  const details=new Map();
  for(const [path,rows] of [['services',servicesList],['products',featured],['portfolio',projects]]) {
    for(const row of rows) details.set('/'+path+'/'+row.slug,row);
  }
  return {site,visible,nav,areas,services:servicesList,products:featured,projects,questions,
    resume:data.resume!==false,details,paths:[...pages,...details.keys()]};
}
module.exports={catalogue,defaults,nav};
