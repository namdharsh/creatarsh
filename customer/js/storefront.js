'use strict';
const menu=document.querySelector('.menu');
if(menu) {
  const nav=document.getElementById('primary');
  function toggle(open) {
    menu.setAttribute('aria-expanded',String(open));
    nav.classList.toggle('open',open);
    if(open) nav.querySelector('a').focus();
  }
  menu.addEventListener('click',()=>toggle(!nav.classList.contains('open')));
  document.addEventListener('keydown',event=>{
    if(event.key==='Escape' && nav.classList.contains('open')) {
      toggle(false);
      menu.focus();
    }
  });
  document.addEventListener('focusin',e=>{
    if(!nav.contains(e.target)&&!menu.contains(e.target)) toggle(false);
  });
}
const contact=document.querySelector('#enquiry');
if(contact) contact.addEventListener('submit',async e=>{
  e.preventDefault();
  const status=contact.querySelector('[role=status]');
  const submit=contact.querySelector('button');
  const fields=Object.fromEntries(new FormData(contact));
  if(Object.values(fields).some(s=>!s.trim()||/[<>]/.test(s))) {
    status.textContent='Complete all fields using plain text.';
    return;
  }
  submit.disabled=true;
  status.textContent='Sending…';
  try {
    const result=await fetch('/api/public/leads',{method:'POST',redirect:'error',
      headers:{'Content-Type':'application/json'},body:JSON.stringify(fields)});
    if(result.status!==201) throw Error();
    const {enquiryId}=await result.json();
    if(!enquiryId) throw Error();
    contact.reset();
    status.textContent='Enquiry received. Reference '+enquiryId;
  } catch {
    status.textContent='Could not confirm delivery. Please try again later.';
  } finally {submit.disabled=false;}
});
