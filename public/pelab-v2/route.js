(function(root){
'use strict';
const ROUTES={home:'首頁','pe-lab':'Circuit Playground',topology:'Topology Explorer',llc:'LLC Design Lab',loss:'Loss Breakdown Lab',aidc:'AIDC Explorer','pe-benchmark':'Power Benchmark',selector:'Topology Selection',animation:'Circuit Animation',magnetics:'Magnetics Design',semiconductor:'Semiconductor Lab',control:'Control Loop Lab',pcb:'PCB Power Lab',archive:'快訊'};
const CATS={
 archive:{label:'快訊',items:[['archive','每日工程快訊']]},
 selector:{label:'架構選型',items:[['selector','選型工作台'],['topology','架構總覽 Topology'],['aidc','AIDC 供電鏈路']]},
 'pe-lab':{label:'電路實驗',items:[['pe-lab','Buck / Boost 實驗室'],['animation','架構時序動畫']]},
 llc:{label:'設計計算',items:[['llc','LLC 諧振槽'],['loss','損耗分析'],['magnetics','磁件設計'],['semiconductor','功率元件'],['control','控制迴路'],['pcb','PCB 導體']]},
 'pe-benchmark':{label:'資料庫',items:[['pe-benchmark','原廠 Reference Design']]}
};
const LEGACY_CALCS=[['/calculators','既有計算器'],['/calculators/buck','Buck 穩態'],['/calculators/ipc2221','PCB 溫升'],['/calculators/efficiency','效率熱損'],['/calculators/gate-drive','閘極驅動']];
const ALIASES={'legacy':'llc','news':'archive','calc-grid-heading':'llc','briefings-heading':'archive','pe-archive':'archive','pe-archive-source':'archive','pe-archive-mount':'archive'};
const routeCat=Object.fromEntries(Object.entries(CATS).flatMap(([cat,v])=>v.items.map(([r])=>[r,cat])));
function resolve(hash){
 const key=String(hash||'').replace(/^#\/?/,'');
 return Object.hasOwn(ROUTES,key)?{route:key,anchor:null}:Object.hasOwn(ALIASES,key)?{route:ALIASES[key],anchor:key}:{route:'home',anchor:null};
}
function init(doc,win){
 const app=doc.getElementById('pelab-v2');if(!app||app.dataset.routeReady)return;
 app.dataset.routeReady='1';
 const workspace=doc.getElementById('pe-workspace'),views=[...app.querySelectorAll('[data-pe-view]')],nav=[...app.querySelectorAll('[data-pe-cat]')];
 const current=doc.getElementById('pe-current-page'),home=doc.getElementById('pe-back-home'),sub=doc.getElementById('pe-subnav');
 let lastRoute=null,previousLocation=doc.referrer||'';
 function size(){const top=Math.max(0,Math.round(app.getBoundingClientRect().top+win.scrollY));app.style.setProperty('--pe-top',top+'px')}
 function render(){
  const {route,anchor}=resolve(win.location.hash),cat=routeCat[route],group=CATS[cat];
  for(const v of views)v.hidden=v.dataset.peView!==route;
  for(const n of nav){if(n.dataset.peCat===(cat||route))n.setAttribute('aria-current','page');else n.removeAttribute('aria-current')}
  sub.replaceChildren();sub.classList.toggle('show',Boolean(group&&group.items.length>1));
  if(group&&group.items.length>1){
   for(const [r,label] of group.items){const a=doc.createElement('a');a.href='#/'+r;a.textContent=label;if(r===route)a.setAttribute('aria-current','page');sub.append(a)}
   if(cat==='llc')for(const [href,label] of LEGACY_CALCS){const a=doc.createElement('a');a.href=href;a.textContent=label+' ↗';a.className='pe-external';sub.append(a)}
  }
  current.textContent=group&&group.items.length>1?group.label+' › '+ROUTES[route]:ROUTES[route];home.hidden=route==='home';app.dataset.currentRoute=route;
  doc.title=ROUTES[route]+' | PE.LAB';
  workspace.scrollTop=0;workspace.scrollLeft=0;win.scrollTo(0,0);
  // A distinct virtual route produces one explicit page_view (including direct deep links).
  if(route!==lastRoute){const pageLocation=new URL('/#/'+route,win.location.href).href;if(typeof win.gtag==='function'){win.gtag('event','page_view',{send_to:'G-E1GDE74W1X',page_location:pageLocation,page_title:doc.title,page_referrer:previousLocation});}lastRoute=route;previousLocation=pageLocation;}
  win.requestAnimationFrame(()=>{
   size();
   const target=anchor&&doc.getElementById(anchor);
   if(target&&workspace.contains(target))workspace.scrollTop+=target.getBoundingClientRect().top-workspace.getBoundingClientRect().top;
   doc.dispatchEvent(new win.CustomEvent('pelab:route',{detail:{route}}));
  });
 }
 function navigate(route){if(!Object.hasOwn(ROUTES,route))route='home';const hash='#/'+route;if(win.location.hash===hash){render();return}win.location.hash=hash}
 app.addEventListener('click',e=>{const a=e.target.closest('a[href^="#/"]');if(!a||e.defaultPrevented||e.button!==0||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;e.preventDefault();navigate(resolve(a.getAttribute('href')).route)});
 win.addEventListener('hashchange',render);win.addEventListener('resize',size);size();render();
}
if(typeof module!=='undefined')module.exports={resolve,init,ROUTES,CATS,routeCat};
else if(root.document.readyState==='loading')root.document.addEventListener('DOMContentLoaded',()=>init(root.document,root));
else init(root.document,root);
})(typeof window==='undefined'?globalThis:window);
