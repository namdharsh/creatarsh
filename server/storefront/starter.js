'use strict';
const seo={seoTitle:'',seoDescription:''};
const item=(slug,title,summary,body)=>({slug,title,summary,body,media:'',...seo});
const heading=(path,title,summary)=>({path,title,summary,...seo});
const link=(label,path)=>({label,path});
const enquiry=link('Request a quote','/contact');
const resume=link('Explore Resume Studio','/tools/resume-studio');
const intro='Choose from 100 templates, edit your details and print a polished resume from your browser.';
const studio='Your draft stays in this browser. Pick a layout and colour palette, enter your experience and review the A4 preview before printing or saving as PDF. Clear the draft when using a shared device.';
module.exports={
  home:{eyebrow:'The Creatarsh collection',title:'Tools for you.',accent:'Software for work.',
    summary:'Build your resume for free, explore business software or talk to us about a project for your team.',
    ...link('Explore products','/products'),secondaryLabel:'Browse tools',secondaryPath:'/tools',
    featured:'Featured products',allLabel:'View all',contactLabel:'Contact',media:'',footer:'Personal tools and business software, together at Creatarsh.',
    seoTitle:'Creatarsh · Personal tools and business software',seoDescription:''},
  navigation:[link('Products','/products'),link('Industries','/industries'),link('Tools','/tools'),link('Pricing','/pricing')],
  banners:[],
  headings:[
    heading('/products','Products','Start with a personal tool or explore software for your business.'),
    heading('/industries','Industries','Explore the work we can discuss with your team.'),
    heading('/tools','Personal tools','Use these tools in your browser without a subscription.'),
    heading('/pricing','Pricing','Try a free tool or ask for an annual quote based on the scope you agree with our team.'),
    heading('/contact','Tell us about your project','Share what you need and how we can reach you. You can ask for a demo or quote before purchasing.'),
    heading('/search','Search Creatarsh','Find a product, industry, plan, tool or page.')
  ],
  sections:[{placement:'/',title:'Planning a business project?',body:'Tell us how your team works. We’ll discuss the scope and prepare a quote before you decide.',media:'',...link('Get in touch','/contact')}],
  media:[{slug:'wordmark',source:'creatarsh-logo.png',alt:'Creatarsh logo'}],
  pages:[item('about','About Creatarsh','We build personal tools and software for growing businesses.',
    'You can try Resume Studio right away. For a business project, contact us to discuss your workflows and request a demo.')],
  policies:require('./policies.json'),
  industries:[
    item('retail','Retail','Discuss stock, orders and customer follow-up.','Tell us how you track your products across locations and what your team needs to see each day.'),
    item('services','Professional services','Plan enquiries, proposals and project handoffs.','Show us how an enquiry becomes a project, which approvals you need and who works with your customers.')
  ],
  products:[
    {...item('resume-studio','Resume Studio',intro,studio),industry:'',...resume},
    {...item('retail-software','Retail software','Plan a workspace for stock, orders and customer records.','Available for consultation. We agree the scope before an annual subscription purchase. A demo or quote is free.'),industry:'retail',...enquiry},
    {...item('service-software','Service business software','Discuss how to organise leads, quotes and project delivery.','Available for consultation. We agree the scope before an annual subscription purchase. A demo or quote is free.'),industry:'services',...enquiry}
  ],
  tools:[{...item('resume-studio','Resume Studio',intro,studio),launcher:'resume'}],
  plans:[
    {...item('personal','Personal','Resume Studio with 100 templates and local draft saving.','Use the editor without an account. Export through your browser’s print dialog.'),product:'resume-studio',price:'Free',paise:null,...resume},
    ...['retail','service'].map((type,i)=>({...item(type+'-annual',i?'Service teams':'Retail teams','An annual subscription for an agreed scope.',
      'Request a free demo or quotation. Custom work begins after verified annual purchase and scope agreement. Development within that scope carries no separate fee. Additional requirements need a new agreement.'),
      product:type+'-software',price:'Annual quote',paise:null,...enquiry}))
  ]
};
