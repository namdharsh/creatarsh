'use strict';
const paths={
  arrow:'M4 12h16m-6-6 6 6-6 6', up:'M5 19 19 5M6 5h13v13',
  code:'m7 7-5 5 5 5m10-10 5 5-5 5M14 4l-4 16',
  pen:'m4 4 5 15 7 1 4-4-1-7L4 4zm0 0 7 7m3 2a2 2 0 1 1-4 0 2 2 0 1 1 4 0m1 8 6-6',
  layers:'m2 7 10-5 10 5-10 5L2 7zm0 5 10 5 10-5M2 17l10 5 10-5',
  cube:'m12 2 9 5v10l-9 5-9-5V7l9-5Zm0 20V12L3 7m9 5 9-5m-4.5 2.5-9-5',
  chart:'M4 20V10m8 10V4m8 16v-6',
  app:'M8 2h8q2 0 2 2v16q0 2-2 2H8q-2 0-2-2V4q0-2 2-2ZM11 18h2',
  web:'M5 3h14q3 0 3 3v12q0 3-3 3H5q-3 0-3-3V6q0-3 3-3ZM2 8h20M6 5.5h.2m3 0h.2M10 12l-2 2 2 2m4-4 2 2-2 2',
  grid:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
  bag:'M4 7h16l1 14H3L4 7zm4 3V6a4 4 0 1 1 8 0v4',
  music:'M9 18V5l12-2v13M9 18a3.5 3 0 1 1-7 0 3.5 3 0 1 1 7 0m12-2a3.5 3 0 1 1-7 0 3.5 3 0 1 1 7 0',
  page:'M5 2h9l5 5v15H5zM14 2v6h5M9 12h6m-6 4h4',
  person:'M16 8a4 4 0 1 1-8 0 4 4 0 0 1 8 0M4 21a8 7 0 0 1 16 0',
  star:'M12 2C11 8 9 11 2 12c7 1 9 4 10 10 1-6 3-9 10-10-7-1-9-4-10-10Z',
  check:'m4 12 5 5L20 6'
};
function icon(key){
  return `<svg class="symbol" aria-hidden="true" viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linejoin="round" stroke-linecap="round"><path d="${paths[key]||paths.grid}"/></svg>`;
}
const scene=`<div class="glass-scene" aria-hidden="true">
  <div class="halo"></div>
  <div class="orbit track-a"><i></i><i></i></div>
  <div class="orbit track-b"><i></i><i></i></div>
  <div class="pedestal"></div>
  <div class="float-stack"><img class="crystal" src="/assets/creatarsh-stack.webp" width="1200" height="1200" alt="" fetchpriority="high"></div>
  <span class="satellite code">${icon('code')}</span>
  <span class="satellite pen">${icon('pen')}</span>
  <span class="satellite stack">${icon('layers')}</span>
  <span class="twinkle">${icon('star')}</span>
  <span class="twinkle second">${icon('star')}</span>
</div>`;
module.exports={icon,scene};
