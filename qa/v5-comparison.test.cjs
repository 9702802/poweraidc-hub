// From repository root, run node qa/v5-comparison.test.cjs (no dependencies, no HTTP).
// Real PE5 event construction and V5 handlers with test-only gate. DOM, trust, validity,
// rendering and time are simulated. This does not verify calculations or GA ingestion.
'use strict'
const assert = require('node:assert/strict')
const fs = require('node:fs'), vm = require('node:vm')
function element() {
  const listeners = {}, nodes = {}
  return {dataset:{}, children:[], append(...children){this.children.push(...children)},
    setAttribute(){}, querySelectorAll(){return []},
    querySelector(s){return ['.b5-result','.b5-count'].includes(s) ? (nodes[s] ||= element()) : null},
    addEventListener(k,fn){(listeners[k] ||= []).push(fn)},
    emit(k,e){assert.ok(listeners[k], k); for (const fn of listeners[k]) fn(e)}}
}
const app = element(), root = element(), document = Object.assign(element(),{
  readyState:'loading', documentElement:element(), body:element(), referrer:'',
  head:{append(){assert.fail('Unexpected request to load a script')}},
  getElementById(id){return ({'pelab-v2':app, 'pe-benchmark':root})[id] || null},
  createElement:element
})
const tasks = new Map()
let sequence=0,now=0, next=0, valid=true
function tick(ms) {
  now += ms
  for (const [id,job] of tasks) if (job.at <= now) {tasks.delete(id); job.fn()}
}
const ctx = vm.createContext({document,URL,URLSearchParams,location:new URL('https://pelab.test/'),
  localStorage:{getItem(){return '1'},setItem(){}},addEventListener(){},
  requestAnimationFrame(){}, cancelAnimationFrame(){},
  setTimeout(fn,ms){tasks.set(++next,{at:now+ms,fn}); return next}, clearTimeout(id){tasks.delete(id)},
  V5Projects:{has:r=>['loss','pe-benchmark'].includes(r),resultState:()=>"valid",snapshot:()=>valid ? {s:{sequence}} : null}
})
ctx.window=ctx.top=ctx
const events=require('./v5-analytics.cjs').observe(ctx)
for (const file of ['public/v5/app.js','public/v5/benchmark.js']) {
  vm.runInContext(fs.readFileSync(file,'utf8'),ctx,{filename:file})
}
assert.equal(ctx.PE5.prod,false)
let attempts=0
const track=ctx.PE5.track
ctx.PE5.track=(name,data)=>{
  if(name==='compare_select')attempts++
  track(name,data)
}
function route(id) {app.dataset.currentRoute=app.dataset.peView=id; ctx.PE5.view(id)}
route('pe-benchmark')
const panel=root.children.find(el=>el.id==='v5-benchmark')
const pair=()=>{const s=ctx.V5Bench.get(); return [s.a,s.b]}
assert.deepEqual(pair(),['PMP41017','PMP22951'])
assert.equal(events('compare_select').length,0)
const html=panel.querySelector('.b5-result').innerHTML
const slots=html.match(/<select data-slot="a"[^>]*>(.*?)<\/select>/s)[1]
const ids=[...slots.matchAll(/<option value="([^"]+)"/g)].map(m=>m[1])
assert.equal(ids.length,16)
function test(label,dataset,value,expected,fields=null,isTrusted=true) {
  const n=events('compare_select').length
  panel.emit(dataset.act?'click':'change',{target:{dataset,value},isTrusted})
  assert.deepEqual(pair(),expected,label)
  const rows=events('compare_select')
  assert.equal(attempts,n+(fields?1:0),label+' calls')
  assert.equal(rows.length,attempts,label+' normalized by PE5')
  if(fields) {
    const {design_a,design_b,tool_id}=rows.at(-1)
    assert.equal(tool_id,'pe-benchmark')
    assert.deepEqual([design_a,design_b],fields,label+' IDs')
  }
}
const initial=pair()
test('vendor TI',{filter:'vendor'},'TI',initial)
test('clear filters',{act:'reset'},'',initial)
test('same B',{slot:'b'},initial[1],initial)
test('swap A/B',{slot:'a'},initial[1],[initial[1],initial[0]])
test('restore A/B',{slot:'b'},initial[1],initial)
test('synthetic input',{slot:'b'},ids[2],[initial[0],ids[2]],null,false)
ctx.V5Bench.set({})
test('change B',{slot:'b'},ids[2],[initial[0],ids[2]],[initial[0],ids[2]])
test('Navitas A',{slot:'a'},'CRPS 4.5 kW',['CRPS 4.5 kW',ids[2]],['navitas-crps-4500w',ids[2]])
test('Navitas alone',{filter:'vendor'},'Navitas',['CRPS 4.5 kW',''])
test('no results',{filter:'topology'},'dab',['',''])
test('reset from empty',{act:'reset'},'',initial)
test('filter changes pair',{filter:'topology'},'llc',[initial[0],ids[2]])
ctx.V5Bench.filter('dab')
assert.deepEqual(pair(),['TIDA-010054',''])
ctx.V5Bench.set({})
assert.equal(attempts,2)
assert.equal(events('compare_select').length,2)
// Every design in the rendered dropdown must have a distinct safe code.
const codes=new Set()
for(const id of ids) {
  const [a,b]=ids.filter(v=>v!==id)
  ctx.V5Bench.set({a,b})
  const code=id==='CRPS 4.5 kW'?'navitas-crps-4500w':id
  test('all designs: '+id,{slot:'b'},id,[a,id],[a,code])
  codes.add(events('compare_select').at(-1).design_b)
}
assert.equal(codes.size,ids.length)
document.emit('change',{isTrusted:true,target:{closest:()=>app,matches:s=>s==='#pe-rows input[type=checkbox]'}})
route('loss')
document.emit('click',{isTrusted:true,target:{id:'v5l-slot-1',closest(s){return s==='button,[data-preset]'?this:null},
  matches:s=>s.includes('#v5l-slot-1')}})
assert.equal(attempts,2+ids.length)
assert.equal(events('compare_select').length,attempts)
console.log('PASS comparison actions, silent filters, reset, swaps, side, legacy and synthetic input, 16 unique safe IDs')
const input=(isTrusted=true)=>document.emit('input',{isTrusted,target:{
  type:'number',tagName:'INPUT',closest:s=>s==='[data-pe-view]'?app:null,
  matches:s=>s.includes('#loss-controls input')
}})
function check(step,expected) {
  const runs=events('calc_run')
  assert.equal(runs.length,expected,step)
  assert.ok(runs.every(row=>row.tool_id==='loss'))
}
tick(500);check('open',0)
input(false);tick(500);check('untrusted input',0)
sequence++;input();tick(250);sequence++;input();tick(499);check('499 ms after second input',0)
tick(1);check('500 ms after second input',1)
input();tick(500);check('same state',1)
sequence++;input();tick(500);check('another changed state',2)
valid=false;input();tick(500);check('invalid snapshot',2)
valid=true;document.emit('v5:calc',{detail:{tool_id:'loss'}});tick(500);check('v5:calc ignored',2)
sequence++;input();route('pe-benchmark');tick(500);check('route changed before timer',2)
assert.equal(events('page_view').filter(ev=>ev.tool_id==='loss').length,1)
route('loss')
sequence++;input();tick(250);ctx.testGate.epoch++;tick(250)
check('pending change discarded across consent boundary',2)
assert.equal(ctx.dataLayer,undefined)
assert.equal(ctx.gtag,undefined)
console.log('PASS 2 distinct calc_run candidates, 500 ms debounce, invalid/route/consent-change suppression (mock DOM, gate and clock)')
