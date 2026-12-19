'use strict';
// DOM stubs exercise the production script, including its event wiring.
// Browser-specific focus, number formatting, layout and touch need a separate check.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const source = fs.readFileSync(require.resolve('../public/pelab-v2/v3.js'), 'utf8');
const near = (x,y,message) => assert(Number.isFinite(x) && Math.abs(x-y) <= 1e-10*Math.max(1,Math.abs(y)),
  message+' (got '+x+', expected '+y+')');
const llc = {lm:60, lr:10, cr:25, q:.4, fn:1};
const loss = {n:4, irms:10, rd:20, es:10, qg:40, vg:10, freq:100, mag:8, other:3, pout:1000};
const typed = {lm:67.521, lr:4.37, cr:23.98, q:.413, fn:1.023,
  n:7, irms:17.33, rd:8.52, es:15.37, qg:31.92, vg:8.12, freq:315.725, mag:6.123, other:1.456, pout:2345.67};
const dragged = {lm:80, lr:12, cr:30, q:.5, fn:.94,
  n:3, irms:8.5, rd:9, es:17, qg:30, vg:8, freq:300, mag:10, other:2, pout:2300};
const nodes = new Map();
const get = id => nodes.get(id);
class Element {
  constructor(tag, attrs, parent = null) {
    Object.assign(this, attrs);
    this.tagName = tag.toUpperCase();
    this.attrs = attrs;
    this.parentElement = parent;
    this.listeners = {};
    this.style = {setProperty(k,v){this[k]=v}};
    this.hidden = Object.hasOwn(attrs,'hidden');
    this.required = Object.hasOwn(attrs,'required');
    this.html = '';
    if (this.id) nodes.set(this.id,this);
    this.defaultValue = attrs.value ?? '';
    this.value = this.defaultValue;
  }
  get innerHTML(){return this.html}
  set innerHTML(s) {
    this.html = s;
    if (!this.id.endsWith('-controls')) return;
    for (const [,tag,raw] of s.matchAll(/<(\w+)([^>]*)>/g)) {
      const attrs = Object.fromEntries([...raw.matchAll(/([\w-]+)(?:="([^"]*)")?/g)].map(m=>[m[1],m[2]??'']));
      if (attrs.id) new Element(tag,attrs,this);
    }
  }
  set textContent(v){this.html=String(v)}
  get textContent(){return this.html.replace(/<[^>]*>/g,'')}
  set value(v) {
    if (this.type!=='range') { this.raw = String(v); return; }
    const lo=+this.min, hi=+this.max;
    let n=Math.max(lo, Math.min(hi, Number(v)));
    // Preserve the browser's clamping and step behavior, or a coarse slider
    // could incorrectly pass a test for precise typed values.
    if(this.step!=='any'){
      const step=+(this.step||1);
      n=lo+Math.round((n-lo)/step)*step;
    }
    this.raw=String(Number(n.toPrecision(14)));
  }
  get value(){return this.raw}
  get valueAsNumber(){return this.raw===''?NaN:Number(this.raw)}
  getAttribute(k){return this.attrs[k]??null}
  setAttribute(k,v){this.attrs[k]=String(v)}
  removeAttribute(k){delete this.attrs[k]}
  addEventListener(name,fn){(this.listeners[name]??=[]).push(fn)}
  dispatch(type,props={}){
    const event={type,target:this,preventDefault(){},...props};
    for (let el=this;el;el=el.parentElement) {
      event.currentTarget=el;
      for(const fn of el.listeners[type]||[]) fn.call(el,event);
    }
  }
}
for(const id of ['llc','llc-controls','llc-results','llc-chart','llc-status',
  'loss','loss-controls','loss-results','loss-bars','loss-chart','pe-rows','pe-compare','bom-list']){
  new Element('div',{id});
}
const window = {PELabData:[]};
const document = {getElementById:get,querySelectorAll:()=>[],documentElement:{dataset:{lang:'zh'}}};
vm.runInNewContext(source,{window,document,MutationObserver:class {observe(){}}},{filename:'v3.js'});
function edit(id,v){
  const input=get(id);
  assert(input,'Missing control '+id);
  input.value=v;
  input.dispatch('input');
}
function checkPair(key,v){
  const manual=get(key+'-manual'), slider=get(key);
  assert.equal(manual?.type,'number',key+' number field');
  assert.equal(slider?.type,'range',key+' slider');
  assert.equal(manual.getAttribute('aria-invalid'),'false');
  assert.equal(get(key+'-err').hidden,true);
  assert.equal(get(key+'-label').for,manual.id);
  assert.equal(slider.getAttribute('aria-labelledby'),key+'-label');
  near(manual.valueAsNumber,v,key+' number');
  near(slider.valueAsNumber,v,key+' slider');
}
function checkResults(values){
  const {lm,lr,cr,q,fn,n,irms,rd,es,qg,vg,freq,mag,other,pout} = values;
  const fr=1e-3/(2*Math.PI*Math.sqrt(lr*cr*1e-15));
  // LLC gain from the normalized reciprocal transfer function 1/H.
  const gain=1/Math.hypot(1+(1-1/fn**2)*lr/lm,q*(fn-1/fn));
  const llcHTML=get('llc-results').textContent;
  for(const result of [fr.toFixed(1)+' kHz',(fr*fn).toFixed(1)+' kHz',(lm/lr).toFixed(2),
    gain.toFixed(3),(Math.sqrt(1000*lr/cr)/q).toFixed(2)+' Ω']){
    assert(llcHTML.includes(result),'LLC result missing '+result+' in '+llcHTML);
  }
  const deviceW = irms**2*rd*1e-3 + freq*1e3*(es*1e-6+qg*1e-9*vg);
  const watts = n*deviceW+mag+other;
  const imported=window.PELabLossCase;
  near(imported.loss,watts,'loss import');
  near(imported.pout,pout,'Pout import');
  near(imported.pin,pout+watts,'Pin import');
  assert(get('loss-results').textContent.includes(watts.toFixed(2)+' W'));
  assert(get('loss-results').textContent.includes((pout/(pout+watts)*100).toFixed(2)+'%'));
  for(const id of ['llc-chart','loss-chart']){
    assert.match(get(id).innerHTML,/polyline/);
    assert.doesNotMatch(get(id).innerHTML,/NaN|Infinity|undefined/);
  }
}
const initial={...llc,...loss};
for(const [k,v] of Object.entries(initial)) checkPair(k,v);
checkResults(initial);
for(const [k,v] of Object.entries(typed)){edit(k+'-manual',v);checkPair(k,v)}
checkResults(typed);
for(const [k,v] of Object.entries(dragged)){edit(k,v);checkPair(k,v)}
checkResults(dragged);
for(const [k,v] of Object.entries(initial)){
  const side=Object.hasOwn(llc,k)?'llc':'loss';
  for(const bad of ['',Number(get(k+'-manual').max)+1,Number(get(k+'-manual').min)-1,...(k==='n'?[1.5]:[])]){
    edit(k+'-manual',bad);
    assert.equal(get(k+'-manual').getAttribute('aria-invalid'),'true');
    assert(!get(k+'-err').hidden&&get(k+'-err').textContent.length>0,k+' missing validation message');
    assert.doesNotMatch(get(side+'-chart').innerHTML,/polyline/,k+' stale curve');
    assert.doesNotMatch(get(side+'-results').innerHTML,/<strong>|NaN|Infinity/,k+' stale results');
    if(side==='loss')assert.equal(get('loss-bars').innerHTML,'');
    else assert.equal(get('llc-status').textContent,'');
    if(side==='loss')assert(!window.PELabLossCase,k+' stale loss case');
    else assert(window.PELabLossCase,'LLC edit must not invalidate a valid loss case');
    edit(k+'-manual',v);
    checkPair(k,v);
  }
}
checkResults(initial);
for(const [k,v] of Object.entries(typed))edit(k+'-manual',v);
get('llc-reset').dispatch('click');
checkResults({...typed,...llc});
get('loss-reset').dispatch('click');
for(const [k,v] of Object.entries(initial)) checkPair(k,v);
checkResults(initial);
const upper={pout:30000,irms:250,n:64,mag:1000,other:1000,es:1000,freq:3000,rd:.01};
for(const [key,v] of Object.entries(upper)){
  edit(key+'-manual',v);
  checkPair(key,v);
}
checkResults({...initial,...upper});
assert.match(get('loss-chart').innerHTML,/3000\.0/);
get('loss-reset').dispatch('click');
for (const [key,v] of Object.entries({pout:5000,irms:50,n:12,freq:1000})){
  assert.equal(+get(key).max,v,'reset slider bounds '+key);
}
edit('lr-manual',3.183);
get('lr-manual').dispatch('keydown',{key:'ArrowUp'});
checkPair('lr',3.193);
get('lr').dispatch('keydown',{key:'ArrowRight',shiftKey:true});
checkPair('lr',3.293);
edit('lr-manual','');
get('lr-manual').dispatch('keydown',{key:'Escape'});
checkPair('lr',3.293);
checkResults({...initial,lr:3.293});
console.log('PASS: 15 number/slider pairs, fractional values, 46 invalid edits and recovery, independent resets, expanded limits, keyboard edits, LLC gain and loss transfer (DOM stubs)');
