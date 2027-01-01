;(()=>{
'use strict'
const $=id=>document.getElementById(id),app=$('pelab-v2'),p=window.V5Projects
const t=(z,e)=>document.documentElement.dataset.lang==='en'?e:z
const bar=document.createElement('div')
bar.id='v5-bar';bar.dataset.noI18n='';bar.hidden=true
bar.setAttribute('aria-label',t('計算摘要','Summary'));app.append(bar)
const current=()=>app.dataset.currentRoute
function sync(){
 const r=current()
 bar.hidden=!p.has(r)
 if(bar.hidden)return
 const data=p.snapshot(r)
 bar.replaceChildren()
 if(!data){bar.textContent=t('請檢查輸入範圍或篩選條件','Check inputs or filters');return}
 if(data.model?.status==='warning'){
   bar.textContent='⚠ '+data.model.warning
   return
 }
 let rows=data.rows
 if(r==='pe-lab')rows=[rows[1],...rows.slice(1+Object.keys(data.s).length),rows[0]]
 if(r==='aidc')rows=[['η',rows[3][1]],...rows.slice(4),...rows.slice(0,3)]
 if(r==='pe-benchmark')rows=[['A',data.s.a],['B',data.s.b||'—']]
 for(const [k,v] of rows){
   const el=document.createElement('span'),b=document.createElement('b')
   el.textContent=k;b.textContent=v;el.append(b);bar.append(el)
 }
}
let frame,timer
function refresh(){
 cancelAnimationFrame(frame);frame=requestAnimationFrame(sync)
}
const onRoute=()=>{
 clearTimeout(timer);refresh();bar.scrollLeft=0
 const names={'pe-lab':t('電路實驗','Circuit lab'),loss:t('損耗分析','Loss lab'),llc:'LLC',selector:t('選型','Select'),'pe-benchmark':t('原廠比較','Compare'),'buck-design':'Buck'}
 $('pe-current-page').dataset.short=names[current()]||$('pe-current-page').textContent.split(' › ').pop()
 
 const sub=$('pe-subnav'),a=sub.querySelector('[aria-current]')
 if(a)sub.scrollLeft+=a.getBoundingClientRect().left-sub.getBoundingClientRect().left-18
 const nav=app.querySelector('.pe-cat-nav'),b=nav.querySelector('[aria-current]')
 if(b)nav.scrollLeft+=b.getBoundingClientRect().left-nav.getBoundingClientRect().left-14
}
document.addEventListener('pelab:route',onRoute)
// The first route event may fire before this deferred file runs.
if(current())onRoute()
// Count a settled change to a real model state. Never send that state or its fingerprint.
const inputs={
 loss:'#loss-controls input', llc:'#llc-controls input,#v5l-llc input',
 'buck-design':'#int-buck-design input[data-value]','gate-drive':'#int-gate-drive input[data-value]',
 ipc2221:'#int-ipc2221 input[data-value]',efficiency:'#int-efficiency input[data-value]',
 pcb:'#eng-pcb .eng-controls input[data-k]'
}
let reference,armed=false
function state(r){
 const snap=p.snapshot(r)
 return snap&&p.resultState(r,snap)==='valid'?JSON.stringify(snap.s):null
}
function resetMeasure(){
 clearTimeout(timer)
 reference=Object.hasOwn(inputs,current())?state(current()):null
}
document.addEventListener('pelab:measurement',resetMeasure)
function settled(tool,action){
 const epoch=window.PE5?.epoch
 clearTimeout(timer)
 const next=state(tool)
 if(!next||next===reference)return
 timer=setTimeout(()=>{
   if(epoch!==window.PE5?.epoch||current()!==tool||next!==state(tool)||next===reference)return
   reference=next
   window.PE5?.track('calc_run',{tool_id:tool,action,result_state:'valid'})
 },500)
}
function accepts(el,r){
 return Object.hasOwn(inputs,r)&&el.matches(inputs[r])&&
   el.closest('[data-pe-view]')?.dataset.peView===r&&!el.closest('[hidden]')&&
   !el.disabled&&['range','number'].includes(el.type)
}
document.addEventListener('input',e=>{
 const r=current(),el=e.target
 if(!el.closest('[data-pe-view]'))return
 refresh()
 if(!accepts(el,r))return
 if(!e.isTrusted){if(!armed)resetMeasure();return}
 settled(r,'manual')
})
document.addEventListener('keydown',e=>{
 const r=current()
 if(e.isTrusted&&['llc','loss'].includes(r)&&accepts(e.target,r)&&/^Arrow/.test(e.key)&&e.defaultPrevented)settled(r,'manual')
})
document.addEventListener('change',e=>{
 if(e.target.closest('[data-pe-view]'))refresh()
 if(e.target.matches('select[data-mode],select[data-unit]'))resetMeasure()
})
document.addEventListener('click',e=>{
 // A trusted frequency shortcut triggers a nested programmatic input in V5Calc.set.
 armed=!!(e.isTrusted&&current()==='loss'&&e.target.closest('#v5l-loss [data-v5l-f]'))
 if(armed)setTimeout(()=>{armed=false},0)
},true)
document.addEventListener('click',e=>{
 if(armed){armed=false;settled('loss','preset_button')}
 else if(e.target.closest('[data-preset],[data-reset],[data-v5l-default],[data-v5l-mode],[data-v5l-slot],#v5l-copy,#llc-reset,#loss-reset'))resetMeasure()
})
document.addEventListener('v5:calc',refresh)
document.addEventListener('v5:refresh',()=>{resetMeasure();refresh()})
document.addEventListener('pelab:route',resetMeasure)
if(current())resetMeasure()
document.addEventListener('click',e=>{
 const el=e.target.closest('button,[data-preset]')
 if(!el||el.closest('#v5-dlg'))return
 refresh()
 const r=current()
 if(el.matches('.pe-int-presets [data-preset]'))window.PE5?.track('preset_loaded',{tool_id:r,preset_id:r+'-'+el.dataset.preset})
 if(el.matches('[data-v5l-mode]'))window.PE5?.track('mode_change',{tool_id:r,mode:el.dataset.v5lMode})
})
let originId=''
$('vf-loss')?.addEventListener('click',()=>{if(location.hash==='#/loss')originId=$('x-model').value})
function folds(){
 const link=document.createElement('a')
 link.id='v5-ref';link.href='#/pe-benchmark';link.dataset.noI18n=''
 link.textContent=t('原廠比較 →','References →')
 $('loss').querySelector('.v45-shortcuts').append(link)
 link.addEventListener('click',()=>{
   window.V5Bench.filter(originId||'llc')
   window.PE5?.track('workflow_transfer',{tool_id:'loss',target_tool:'pe-benchmark',topology_id:originId||'llc'})
 })
 
 for(const panel of app.querySelectorAll('#llc-controls,#loss-controls,.pe-int-form,.eng-controls')){
   const button=document.createElement('button')
   if(!panel.children.length||panel.querySelector('.v5-fold'))continue
   button.type='button';button.className='v5-fold';button.dataset.noI18n=''
   button.textContent=t('輸入參數','Input settings')
   button.setAttribute('aria-expanded','true')
   button.onclick=()=>button.setAttribute('aria-expanded',button.getAttribute('aria-expanded')!=='true')
   // Preserve the original grid and listeners. Hide only its children.
   panel.prepend(button)
 }
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',folds)
else folds()
})()
