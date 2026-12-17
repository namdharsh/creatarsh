'use strict';
const {createHash}=require('node:crypto');
const path=require('node:path');
const {ensure}=require('../identity/validation');
const {assets,filename}=require('./schema');

const types={png:'image/png',jpg:'image/jpeg',webp:'image/webp'};
const limit=4*1024*1024;
async function object(name,origin,request=fetch) {
  ensure(origin && filename.test(name),404,'MEDIA_UNAVAILABLE');
  const [hash,ext]=name.split('.');
  const response=await request(origin+'/creatarsh-public/'+name,{
    redirect:'error',signal:AbortSignal.timeout(6000),credentials:'omit'
  });
  const ok=condition=>ensure(condition,502,'MEDIA_UNAVAILABLE');
  ok(response.status===200 && response.headers.get('content-type')===types[ext] &&
    Number(response.headers.get('content-length'))<=limit);
  const chunks=[];
  let size=0;
  for await (const chunk of response.body) {
    size+=chunk.length;
    ok(size<=limit);
    chunks.push(chunk);
  }
  const data=Buffer.concat(chunks);
  ok(createHash('sha256').update(data).digest('hex')===hash);
  const signature={png:'89504e470d0a1a0a',jpg:'ffd8ff',webp:'52494646'}[ext];
  ok(data.subarray(0,signature.length/2).toString('hex')===signature);
  if (ext==='webp') ok(data.subarray(8,12).toString()==='WEBP');
  return {data,type:types[ext]};
}
async function send(res,site,slug,config,directory) {
  const item=site.media.find(m=>m.slug===slug);
  ensure(item,404,'MEDIA_UNAVAILABLE');
  res.set('Content-Security-Policy',"default-src 'none'; sandbox");
  if (assets.includes(item.source)) return res.sendFile(path.join(directory,'assets',item.source));
  const {data,type}=await object(item.source,config.mediaOrigin);
  res.type(type).send(data);
}
module.exports={object,send};
