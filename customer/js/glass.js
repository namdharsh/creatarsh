'use strict';
(()=>{
  const motion=matchMedia('(prefers-reduced-motion: no-preference)');
  const scene=document.querySelector('.glass-scene');
  if(scene&&matchMedia('(pointer: fine)').matches){
    const hero=scene.parentElement;
    let frame=0;
    function tilt(x,y) {
      scene.style.setProperty('--px',(-y*7)+'deg');
      scene.style.setProperty('--py',(x*9)+'deg');
      scene.style.setProperty('--x',(-12*x)+'px');
      scene.style.setProperty('--y',(-12*y)+'px');
    }
    hero.addEventListener('pointermove',e=>{
      if(!motion.matches||frame) return;
      frame=requestAnimationFrame(()=>{
        const box=hero.getBoundingClientRect();
        tilt((e.clientX-box.left)/box.width-.5,(e.clientY-box.top)/box.height-.5);
        frame=0;
      });
    });
    function reset(){cancelAnimationFrame(frame);frame=0;tilt(0,0);}
    hero.addEventListener('pointerleave',reset);
    motion.addEventListener('change',reset);
  }
  if(motion.matches&&'IntersectionObserver' in window){
    const observer=new IntersectionObserver(entries=>{
      let i=0;
      for(const entry of entries) if(entry.isIntersecting){
        entry.target.style.setProperty('--delay',(i++%4)*65+'ms');
        entry.target.classList.add('entered');
        observer.unobserve(entry.target);
      }
    },{rootMargin:'0px 0px 45px'});
    document.querySelectorAll('.reveal,.tile').forEach(el=>observer.observe(el));
  }
})();
