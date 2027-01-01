// Optional DOM contract test. Use Node 22.12+ after npm ci.
// Only uses parsers already in the Astro lockfile. This is not a browser test.
process.chdir(require('node:path').resolve(__dirname,'..'))
const p=require('parse5'), sel=require('css-select'),dh=require('domhandler'),du=require('domutils'),vm=require('vm'),fs=require('fs'),assert=require('assert/strict')
function adapt(node){
  const n=node.nodeName==='#text'?new dh.Text(node.value):new dh.Element(node.tagName||'div',Object.fromEntries((node.attrs||[]).map(a=>[a.name,a.value])))
  for(const el of node.childNodes||[])du.appendChild(n,adapt(el))
  if(n.name==='select')n.value=(n.querySelector('option[selected]')||n.querySelector('option'))?.value
  return n;
}
const pr=dh.Element.prototype
Object.assign(pr,{
  querySelector(s){return sel.selectOne(s,this)},querySelectorAll(s){return sel.selectAll(s,this)},closest(s){return sel.is(this,s)?this:this.parent.closest(s)},
  append(el){du.appendChild(this,el)},before(el){du.prepend(this,el)},getAttribute(k){return this.attribs[k]},setAttribute(k,v){this.attribs[k]=String(v)},addEventListener(k,fn){((this.ev??={})[k]??=[]).push(fn)},
  dispatchEvent(ev){for(let el=this;el;el=el.parent)for(const fn of el.ev?.[ev.type]||[])fn.call(el,{target:this,currentTarget:el})},
  click(){this.dispatchEvent({type:'click'})}
})
const prop=(k,get,set)=>Object.defineProperty(pr,k,{get,set})
for (const key of ['id','className','value','type','min','max','step']) {const k=key==='className'?'class':key;prop(key,function(){return this.attribs[k]??''},function(v){this.attribs[k]=String(v)})}
prop('textContent',function(){return du.textContent(this)},function(v){this.children=[];du.appendChild(this,new dh.Text(v))})
prop('innerHTML',function(){return du.getInnerHTML(this)},function(s){this.children=[];for(const el of p.parseFragment(s).childNodes)du.appendChild(this,adapt(el))})
prop('selectedOptions',function(){return this.querySelectorAll('option').filter(e=>e.value===this.value)})
prop('classList',function(){return {add:c=>this.className+=' '+c}})
prop('style',function(){return {setProperty(){}}})
prop('valueAsNumber',function(){return this.value===''?NaN:+this.value})
prop('validity',function(){return {valid:this.value!==''&&Number.isFinite(+this.value)&&(!this.min||+this.value>=+this.min)&&(!this.max||+this.value<=+this.max)&&(this.step!=='1'||Number.isInteger(+this.value))}})
prop('dataset',function(){return this.dataAttrs??=Object.fromEntries(Object.entries(this.attribs).filter(([k])=>k.startsWith('data-')).map(([k,v])=>[k.slice(5).replace(/-([a-z])/g,(m,g)=>g.toUpperCase()),v]))})
const source=fs.readFileSync('src/components/PelabV2.astro','utf8')
const d=adapt(p.parseFragment(source.match(/<section [^>]*id="(?:llc|loss|buck-design)"[\s\S]*?<\/section>/g).join('')+'<div id="pe-rows"></div><div id="pe-compare"></div><div id="bom-list"></div>'))
d.createElement=tag=>new dh.Element(tag,{})
d.documentElement={dataset:{lang:'zh'}}
const $=d.getElementById=id=>d.querySelector('#'+id)
const tracked=[]
const ctx={document:d,MutationObserver:class {observe(){}},window:{PELabData:[],PE5:{track:(name,data)=>tracked.push({name,...data})}},Event,CustomEvent,URL,location:new URL('https://example.test/?preset=llc-loss-200khz-1kw#/loss')}
for(const file of ['pelab-v2/v3','pelab-v2/integrated-model','pelab-v2/integrated-ui','v5/loss'])vm.runInNewContext(fs.readFileSync('public/'+file+'.js','utf8'),ctx,{filename:file+'.js'})
const api=ctx.window.V5Calc
assert.equal(api.get('loss').freq,200)
for(const id of Object.keys(api.presets)){
  assert(api.load(id),id)
  const route=api.routeFor(id),summary=api.summary(route)
  assert(summary.length>=2 && summary.every(([k,v])=>k&&v&&!/NaN|Infinity|undefined/.test(v)),id)
  assert.deepEqual(tracked.at(-1),{name:'preset_loaded',preset_id:id,tool_id:route})
  for(const [key,v] of Object.entries(api.presets[id]))assert.equal(api.get(route)[key],v,id+' '+key)
  if(id==='llc-zvs-boundary-light-load')assert.equal(summary[2][1],'-10.00 nC')
  if(id==='llc-cr-voltage-stress')assert.equal(summary[0][1],'350.05 V')
  if(id==='llc-loss-100khz-1kw')assert.equal(summary[3][1],'+16.64 W')
}
$('v5l-slot-1').click()
d.querySelector('[data-v5l-f="200"]').click()
const state=api.get('loss')
assert.equal(state.active,1)
assert.equal(state.freq,200)
$('v5l-slot-0').click()
assert.equal(api.get('loss').active,0)
assert(api.set('loss',state))
assert.deepEqual(api.get('loss'),state)
assert.equal(api.set('loss',{...state,otherCase:{n:1}}),false)
assert.deepEqual(api.get('loss'),state)
$('n-manual').value='-1'
$('n-manual').dispatchEvent({type:'input'})
assert.equal(api.get('loss'),null)
$('loss-reset').click()
assert.equal(api.get('loss').n,4)
console.log('PASS: simulated DOM, 12 preset events and inputs, loss A/B state restore, invalid inputs and reset.')
