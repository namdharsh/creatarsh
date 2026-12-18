'use strict';
const {randomUUID}=require('node:crypto');
const privateKey=/authorization|cookie|password|secret|token|mongo|razorpay|api[_-]?key|email|phone|address|^ip$|agent|url|path|body|headers|query|params|signature|stack|message|payload|session/i;
function redact(value,key='',depth=0) {
  if(depth>6||privateKey.test(key)) return '[REDACTED]';
  if(typeof value==='string'&&/https?:|mongodb|bearer |@|eyJ[a-zA-Z0-9_-]{12}/i.test(value)) return '[REDACTED]';
  if(Array.isArray(value)) return value.slice(0,20).map(item=>redact(item,'',depth+1));
  if(value&&typeof value==='object') return Object.fromEntries(
    Object.entries(value).slice(0,32).map(([k,v])=>[k,redact(v,k,depth+1)]));
  return value;
}
// Only bounded server-generated metadata crosses the logging boundary.
function log(level,event,fields={}) {
  const entry={timestamp:new Date().toISOString(),level,event:/^[a-z_]{1,48}$/.test(event)?event:'event'};
  if(/^[a-f0-9-]{36}$/.test(fields.requestId)) entry.requestId=fields.requestId;
  if(['GET','POST','PATCH','DELETE','PUT','HEAD','OPTIONS'].includes(fields.method)) entry.method=fields.method;
  for(const name of ['statusCode','durationMs','count','inflight']) {
    if(Number.isSafeInteger(fields[name])) entry[name]=fields[name];
  }
  if(['site','legacy','identity','tenant','payment','cms','health','platform'].includes(fields.area)) entry.area=fields.area;
  const output=JSON.stringify(entry);
  if(level==='error') console.error(output);
  else if(level==='warn') console.warn(output);
  else console.log(output);
}
const logger={redact};
for(const level of ['info','warn','error','debug']) logger[level]=(event,data)=>{
  if(level!=='debug'||process.env.NODE_ENV!=='production') log(level,event,data);
};
function requestLogger(req,res,next) {
  req.requestId=randomUUID();
  res.setHeader('X-Request-Id',req.requestId);
  next();
}
module.exports={requestLogger,logger,redact};
