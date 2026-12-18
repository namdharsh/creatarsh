'use strict';
const service=require('./service');
const {tenant}=require('../identity/context');
const {fields}=require('../identity/validation');

function install(secure) {
  const root='/businesses/:businessId/operations';
  function route(method,path,permission,fn) {
    secure(method,root+path,'annual + member '+permission,async(ctx,req)=>{
      fields(req.query,[]);
      const scoped=await tenant(ctx,req.params.businessId,permission);
      return fn(scoped,req.body);
    });
  }
  route('get','','read',ctx=>service.overview(ctx));
  route('get','/export','export',ctx=>service.overview(ctx,true));
  route('post','/validate','team',service.checkImport);
  for(const op of ['modules','import','records','revise','stock','invoices','payments','expenses','reverse']) {
    const owner=['modules','import','reverse'].includes(op);
    route('post','/'+op,owner?'team':'write',(ctx,body)=>service.execute(ctx,op,body));
  }
}
module.exports={install};
