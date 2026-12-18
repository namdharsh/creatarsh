'use strict';
const {logger}=require('../lib/logger');
function area(path) {
  if(['/ready','/health','/api/health/ready','/api/health/live'].includes(path)) return 'health';
  if(path.startsWith('/api/v1/webhooks/')||/\/annual(?:\/|$)/.test(path)) return 'payment';
  if(path.startsWith('/api/v1/platform/')) return 'platform';
  if(path.startsWith('/api/v1/businesses/')) return 'tenant';
  if(path.startsWith('/api/v1/cms')) return 'cms';
  if(path.startsWith('/api/v1/')) return 'identity';
  return path.startsWith('/api/')?'legacy':'site';
}
function monitor(config,output=logger,clock=Date.now) {
  const started=clock(),counters={},events=[],last=new Map();
  let inflight=0;
  function alert(event,fields={}) {
    if(last.has(event)&&clock()-last.get(event)<60000) return;
    last.set(event,clock());
    events.unshift({event,at:new Date(clock()),area:fields.area});
    if(events.length>30) events.pop();
    output.error(event,fields);
  }
  function handle(req,res,next) {
    const start=clock(),group=area(req.path);
    const row=counters[group]??={requests:0,errors:0,denied:0,limited:0,slow:0};
    inflight++;
    let finished=false;
    const finish=()=>{
      if(finished) return;
      finished=true;
      inflight--;
      const statusCode=res.writableFinished?res.statusCode:499;
      const durationMs=Math.max(0,clock()-start);
      const meta={requestId:req.requestId,method:req.method,statusCode,durationMs,area:group};
      row.requests++;
      if(statusCode===401||statusCode===403) row.denied++;
      if(statusCode===429) {row.limited++;alert('rate_limited',meta);}
      if(statusCode>=500) {row.errors++;alert(group==='health'?'readiness_failed':'request_failed',meta);}
      if(durationMs>=config.slowMs) {row.slow++;alert('slow_request',meta);}
      if(config.logRequests||statusCode>=500) output.info('http_request',meta);
    };
    res.once('finish',finish);
    res.once('close',finish);
    if(inflight>config.maxInflight&&group!=='health') {
      alert('capacity_exceeded',{area:group,inflight});
      return res.status(503).set('Retry-After','5').json({error:{code:'BUSY'}});
    }
    next();
  }
  return {handle,alert,snapshot:()=>({started:new Date(started),inflight,counters,events})};
}
module.exports={monitor};
