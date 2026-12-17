'use strict';
// No external service. Only send after this process owns the loopback listener.
const net=require('node:net');
const assert=require('node:assert/strict');
const crypto=require('node:crypto');
const {once}=require('node:events');
const {createMailer}=require('../server/identity/mail');
(async()=>{
 const sent=[];
 const inbox=net.createServer(s=>{
  s.write('220 Local SMTP\r\n');
  let input='',body=false;
  s.on('data',data=>{
   input+=data.toString();
   while(input.includes('\r\n')){
     const i=input.indexOf('\r\n'), line=input.slice(0,i);
     input=input.slice(i+2);
     if(body && line!=='.'){sent.push(line);continue;}
     body=false;
     if(line==='DATA'){body=true;s.write('354 Continue\r\n');}
     else if(line==='QUIT')s.end('221 Done\r\n');
     else s.write('250 OK\r\n');
   }
  });
 });
 inbox.listen(1025,'127.0.0.1');
 await once(inbox,'listening');
 try {
  process.env.SMTP_HOST='127.0.0.1';process.env.SMTP_FROM='accounts@creatarsh.in';
  const token=crypto.randomBytes(32).toString('base64url');
  const local='http://127.0.0.1:5000';
  await createMailer({identityOrigin:local})('demo@example.invalid','verify',token);
  assert.ok(sent.join('').replaceAll('=3D','=').replaceAll('=','').includes('/workspace#verify'+token));
  console.log('PASS loopback SMTP handoff and verification fragment');
 }finally{inbox.close();}
})().catch(e=>{console.error('SMTP test failed',e.code||e.name);process.exitCode=1;});
