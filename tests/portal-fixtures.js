'use strict';
const {modules}=require('./operations-fixtures');
const {randomBytes}=require('node:crypto');
const key=()=>randomBytes(16).toString('hex');
const field={label:'Details',key:'details',type:'text',required:true};
function configuration(slug='willow',title='Willow Studio',selected=['invoices','orders','support','appointments','notifications']) {
  return {schema:1,slug,title,summary:'Track your orders and request a studio visit.',theme:'forest',
    modules:selected,forms:selected.filter(m=>!['invoices','notifications'].includes(m)).map(module=>({
      module,label:module==='support'?'Ask for help':module==='appointments'?'Plan a visit':'Place an order',
      fields:[field],columns:['status','details','created'],workflow:module==='support'?'direct':'review'
    })),dashboard:['open','completed'],groupBy:'module'};
}
async function directory(business,recipients) {
  await business.post('modules',{version:0,modules});
  const {ids}=await business.post('import',{rows:[
    {kind:'service',name:'Book binding',paise:25000,code:'BIND'},
    ...recipients.map((r,i)=>({kind:'customer',code:'C'+i,name:'Client '+(i+1),email:r.email,note:'Staff only'}))]});
  const itemId=ids.shift();
  for(const [i,customerId] of ids.entries()) await business.post('invoices',{customerId,lines:[{itemId,quantity:i+1,revision:1}]});
  return {ids,itemId,root:business.root+'/portal',studio:business.root+'/portal/studio'};
}
const mine='/personal/relationships';
const path=link=>mine+'/'+link.businessId+'/'+link.linkId;
module.exports={directory,configuration,key,mine,path};
