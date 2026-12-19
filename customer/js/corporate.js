'use strict';
(()=>{
  const links={home:'/',products:'/products',ecosystem:'/ecosystem',about:'/about',contact:'/contact',capabilities:'/services'};
  const hash=location.hash.slice(1);
  if(location.pathname==='/') {
    if(hash!=='home'&&Object.hasOwn(links,hash)) return location.replace(links[hash]);
    if(/^division-[a-z0-9-]+$/.test(hash)) return location.replace('/ecosystem#'+hash);
  }
  const toggle=document.querySelector('.menu-toggle'),nav=document.querySelector('#main-nav');
  function menu(open) {
    toggle.setAttribute('aria-expanded',String(open));
    toggle.setAttribute('aria-label',open?'Close navigation':'Open navigation');
    nav.classList.toggle('open',open);
    if(open) nav.querySelector('a')?.focus();
  }
  toggle.addEventListener('click',()=>menu(!nav.classList.contains('open')));
  document.addEventListener('keydown',event=>{
    if(event.key==='Escape'&&nav.classList.contains('open')) {menu(false);toggle.focus();}
  });
  document.addEventListener('click',e=>{if(!toggle.contains(e.target)) menu(false);});
  document.addEventListener('focusin',e=>{if(!nav.contains(e.target)&&e.target!==toggle) menu(false);});
  const buttons=document.querySelectorAll('.sample-tabs button');
  for(const button of buttons) button.addEventListener('click',()=>{
    for(const row of buttons){
      row.setAttribute('aria-pressed',String(row===button));
      document.getElementById(row.getAttribute('aria-controls')).hidden=row!==button;
    }
  });
  const form=document.getElementById('contactForm');
  if(form) form.addEventListener('submit',async event=>{
    event.preventDefault();
    const submit=form.querySelector('button'),status=form.querySelector('[role=status]');
    if(submit.disabled) return;
    const data=Object.fromEntries(new FormData(form));
    status.classList.remove('error');
    if(!data.name.trim()||!data.requirements.trim()) {
      status.textContent='Please enter your name and message.';
      return;
    }
    submit.disabled=true;
    status.textContent='Sending…';
    try {
      const response=await fetch('/api/public/leads',{method:'POST',redirect:'error',credentials:'omit',
        headers:{'Content-Type':'application/json'},body:JSON.stringify({...data,projectType:'Corporate enquiry'}),
        signal:AbortSignal.timeout(15000)});
      const result=await response.json();
      if(response.status!==201||!result.enquiryId) throw Error();
      form.reset();
      form.elements.requirements.value='';
      status.textContent='Enquiry received. Your reference is '+result.enquiryId+'.';
    } catch {
      status.classList.add('error');
      status.textContent='We couldn’t confirm your enquiry. Your message is still here. Please try again later.';
    } finally {submit.disabled=false;}
  });
})();
