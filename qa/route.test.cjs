const assert=require('node:assert/strict');
const {ROUTES,CATS,resolve,init}=require('../public/pelab-v2/route.js');
function el(o={}){return {dataset:{},hidden:false,attrs:{},kids:[],style:{setProperty(k,v){this[k]=v}},scrollTop:0,scrollLeft:0,setAttribute(k,v){this.attrs[k]=v},removeAttribute(k){delete this.attrs[k]},replaceChildren(){this.kids=[]},append(a){this.kids.push(a)},classList:{toggle(k,v){this[k]=v}},getBoundingClientRect(){return {top:20}},...o}}
const names=Object.keys(ROUTES);assert.equal(names.length,18);
const views=names.map(peView=>el({dataset:{peView}}));
const nav=['home',...Object.keys(CATS)].map(peCat=>el({dataset:{peCat}}));
const app=el({querySelectorAll(sel){return sel==='[data-pe-view]'?views:nav},addEventListener(){}});
const elements={'pelab-v2':app,'pe-workspace':el({contains(){return false}}),'pe-current-page':el(),'pe-back-home':el(),'pe-subnav':el()};
const callbacks={},events=[],pv=[];
const doc={referrer:'https://example.com/',getElementById:id=>elements[id],createElement:()=>el(),dispatchEvent:e=>events.push(e.detail.route)};
const win={location:{hash:'',href:'https://poweraidc-hub.pages.dev/'},scrollY:0,scrollTo(x,y){assert.equal(x,0);assert.equal(y,0)},PE5:{view:r=>pv.push(r)},gtag:()=>assert.fail('Raw gtag fallback'),requestAnimationFrame:f=>f(),CustomEvent:function(_,x){this.detail=x.detail},addEventListener:(n,f)=>callbacks[n]=f};
init(doc,win);
function verify(route){assert.equal(views.filter(v=>!v.hidden).length,1);assert.equal(views.find(v=>!v.hidden).dataset.peView,route);assert.equal(nav.filter(n=>n.attrs['aria-current']==='page').length,1);assert.equal(events.at(-1),route);assert.equal(elements['pe-workspace'].scrollTop,0);assert.equal(elements['pe-back-home'].hidden,route==='home')}
verify('home');
for(const n of names.slice(1)){assert.equal(resolve('#'+n).route,n);assert.equal(resolve('#/'+n).route,n);win.location.hash='#/'+n;elements['pe-workspace'].scrollTop=500;callbacks.hashchange();verify(n)}
assert.equal(pv.length,18);
callbacks.hashchange();assert.equal(pv.length,18);
for(const [hash,target] of [['#calc-grid-heading','llc'],['#briefings-heading','archive'],['#pe-lab','pe-lab'],['#pe-benchmark','pe-benchmark'],['#legacy','llc'],['#news','archive']]){win.location.hash=hash;callbacks.hashchange();verify(target);}
win.location.hash='#/llc';callbacks.hashchange();assert.equal(elements['pe-subnav'].kids.filter(a=>a.href.startsWith('#/')).length,10);assert.equal(elements['pe-subnav'].kids.length,11);assert.equal(elements['pe-subnav'].kids[1].href,'/wca/');assert.equal(elements['pe-subnav'].kids.filter(k=>k.attrs['aria-current']==='page').length,1);
assert.deepEqual(pv.slice(0,18),names)
delete win.PE5;win.location.hash='#/control';callbacks.hashchange();verify('control')
console.log('PASS: 18 routed views, six category routes, legacy hashes, 10 integrated design sublinks + WCA, fresh route event, single PE5 owner, no raw fallback');
