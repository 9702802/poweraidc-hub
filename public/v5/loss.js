/* PE.LAB 5 · All numbers are in the units printed beside the controls. */
(function () {
'use strict';
const LOSS = 'loss', LLC = 'llc', BUCK = 'buck-design';
const base = {n:4, irms:10, rd:20, es:10, qg:40, vg:10, freq:100, mag:8, other:3, pout:1000};
const tank = {lm:60, lr:10, cr:25, q:0.4, fn:1};
const crCase = {vbus:400, fs:300, cr:25, irms:5};
const zvsCase = {vbus:400, qoss:40, cstray:50, iedge:0.9, td:100};
const buckUnits = {vin:'V', vout:'V', i:'A', fs:'kHz', l:'uH', c:'uF', esr:'mOhm'};
const presets = {
  'buck-24v-to-5v-10a':{vin:24,vout:5,i:10,fs:500,l:3.3,c:100,esr:5},
  'buck-48v-to-12v-20a':{vin:48,vout:12,i:20,fs:400,l:4.7,c:220,esr:5},
  'llc-loss-100khz-1kw':{...base}, 'llc-loss-200khz-1kw':{...base,freq:200},
  'llc-loss-500khz-1kw':{...base,freq:500}, 'llc-loss-1mhz-1kw':{...base,freq:1000},
  'llc-gain-q02':{...tank,q:0.2,fn:0.6}, 'llc-gain-q04':{...tank},
  'llc-gain-q08':{...tank,q:0.8,fn:0.9}, 'llc-capacitive-region-boundary':{...tank,fn:0.6},
  'llc-cr-voltage-stress':{mode:'cr',...crCase},
  'llc-zvs-boundary-light-load':{mode:'zvs',...zvsCase}
};
function routeFor(id) {
  if (typeof id!=='string'||!Object.hasOwn(presets,id)) return null;
  return id.startsWith('buck-') ? BUCK : id.startsWith('llc-loss-') ? LOSS : LLC;
}
function presetAt(url) {
  const q=url.searchParams;
  const id=q.get('preset') || (q.get('utm_source')==='seo' && q.get('utm_medium')==='pseo' && q.get('utm_campaign'));
  const route=routeFor(id), hash=url.hash.replace(/^#\/?/,'');
  return route && (!hash||hash===route||(hash==='buck'&&route===BUCK)) ? id : null;
}
function loss(v, frequency=v.freq) {
  const parts = [v.n*v.irms**2*v.rd/1000, v.n*v.es*frequency/1000,
    v.n*v.qg*v.vg*frequency/1e6, v.mag, v.other];
  const total=parts.reduce((a,b)=>a+b,0);
  return {parts,total,eta:100*v.pout/(v.pout+total)};
}
function boundary({lr,lm,cr,q,fn}) {
  const r=lr/lm, fr=1/(2*Math.PI*Math.sqrt(lr*cr*1e-15))/1000;
  const u=q*q-r*(1+r);
  const edge=fr*Math.sqrt((u+Math.hypot(u,2*q*r))/(2*q*q));
  const gain=x=>1/Math.hypot(1+(1-1/x**2)*r,q*(x-1/x));
  return {edge,margin:fn*fr-edge,gain:gain(fn),slope:(gain(fn+.001)-gain(fn-.001))/(.002*fr)};
}
function crStress({vbus,fs,cr,irms}) {
  const ac=irms*1e6/(2*Math.PI*fs*cr), bias=vbus/2, peak=Math.SQRT2*ac;
  return {ac,rms:Math.hypot(bias,ac),max:bias+peak,min:bias-peak};
}
function zvs({vbus,qoss,cstray,iedge,td}) {
  const required=2*qoss+cstray*vbus/1000;
  return {required,current:required/td,margin:iedge*td-required,time:iedge?required/iedge:null};
}
if (typeof module!=='undefined' && typeof document==='undefined') {
  module.exports={presets,routeFor,presetAt,loss,boundary,crStress,zvs}; return;
}
const el=id=>document.getElementById(id);
const en=document.documentElement.dataset.lang==='en', t=(zh,eng)=>en?eng:zh;
const f=(v,d=2)=>v.toFixed(d), compact=v=>Number(v.toPrecision(6)).toString();
const signed=v=>(+f(v)>0?'+':'') + (+f(v)===0?'0.00':f(v));
const invalid=t('請先修正標示的輸入值。','Correct the marked values first.');
const accents=['#50e3ce','#ffda53'];
const labels=t(['導通','切換','閘極驅動','磁件','其他'],['Conduction','Switching','Gate drive','Magnetics','Other']);
const fields={loss:Object.keys(base),llc:Object.keys(tank),'buck-design':Object.keys(buckUnits),cr:Object.keys(crCase),zvs:Object.keys(zvsCase)};
let llcMode='tank', active=0;
const cases=[{...base},{...base,freq:500}];
const valueField=(route,k)=>el(route===BUCK?'i-buck-design-'+k:route==='cr'||route==='zvs'?'v5l-'+route+'-'+k:k+'-manual');
const unitField=k=>el('int-buck-design').querySelector('[data-unit="'+k+'"]');
const scales={V:1,mV:.001,A:1,mA:.001,Hz:1,kHz:1000,MHz:1e6,nH:1,uH:1e3,mH:1e6,H:1e9,nF:1,uF:1e3,mF:1e6,F:1e9,mOhm:1,Ohm:1000};
function read(route) {
  if (!Object.hasOwn(fields,route)) return null;
  const values={};
  for(const k of fields[route]) {
    const input=valueField(route,k);
    if(!input||!Number.isFinite(input.valueAsNumber)||!input.validity.valid) return null;
    let v=input.valueAsNumber;
    if(route===BUCK) v=Number((v*scales[unitField(k).value]/scales[buckUnits[k]]).toPrecision(12));
    if(!Number.isFinite(v))return null;
    values[k]=v;
  }
  if(route===BUCK&&el('int-buck-design').querySelector('[role=alert]'))return null;
  return values;
}
function get(route) {
  if(route===LOSS){
    const v=read(LOSS);
    return v?{...v,active,otherCase:{...cases[1-active]}}:null;
  }
  if(route!==LLC||llcMode==='tank')return read(route);
  const values=read(llcMode);
  return values?{mode:llcMode,...values}:null;
}
function fits(target,k,v){
  const input=valueField(target,k);
  return input&&Number.isFinite(v)&&(input.min===''||v>=+input.min)&&(input.max===''||v<=+input.max)&&(k!=='n'||Number.isInteger(v));
}
function set(route,values) {
  if(![BUCK,LLC,LOSS].includes(route)||!values||typeof values!=='object')return false;
  const mode=route===LLC?(values.mode||'tank'):null;
  if(mode&&!['tank','cr','zvs'].includes(mode))return false;
  const target=mode&&mode!=='tank'?mode:route;
  const keys=fields[target].filter(k=>Object.hasOwn(values,k));
  if(!keys.length)return false;
  const merged=route===BUCK?{...read(BUCK),...values}:null;
  if(merged) {
    try {
      window.PELabIntegrated.buckSteadyState({vin:merged.vin,vout:merged.vout,fsw:merged.fs*1000,
        inductance:merged.l*1e-6,capacitance:merged.c*1e-6,esr:merged.esr*1e-3,iout:merged.i});
    }catch{return false}
  }
  if(!keys.every(k=>fits(target,k,values[k])))return false;
  if(route===LOSS && (Object.hasOwn(values,'active')||Object.hasOwn(values,'otherCase'))){
    if(![0,1].includes(values.active)||!values.otherCase||!fields.loss.every(k=>keys.includes(k)&&fits(LOSS,k,values.otherCase[k])))return false;
    active=values.active;
    cases[1-active]=Object.fromEntries(fields.loss.map(k=>[k,values.otherCase[k]]));
  }
  if(mode)showMode(mode);
  for(const k of keys) {
    if(route===BUCK){
      const unit=unitField(k);
      unit.value=unit.dataset.previous=buckUnits[k];
    }
    valueField(target,k).value=String(values[k]);
  }
  valueField(target,keys[0]).dispatchEvent(new Event('input',{bubbles:true}));
  return !!get(route);
}
function summary(route) {
  if(!get(route))return [];
  const selector=route===BUCK?'#int-buck-design .pe-int-metrics':route===LLC&&llcMode!=='tank'?'#v5l-'+llcMode+'-values':'#'+route+'-results';
  const rows=[...document.querySelectorAll(selector+' > div')].map(node=>['small','strong'].map(tag=>node.querySelector(tag)?.textContent.trim()||''));
  if(route===LOSS){
    const a=loss(cases[0]), b=loss(cases[1]);
    rows.push(['Δη B − A',signed(b.eta-a.eta)+' pp'],['ΔP B − A',signed(b.total-a.total)+' W']);
  }
  if(route===LOSS){
    for(const [i,v] of cases.entries()){
      const m=loss(v),label=i?'B':'A'
      rows.push([label+' · '+v.freq+' kHz',f(m.total)+' W · '+f(m.eta)+'%'])
      for(const [j,x] of m.parts.entries())rows.push([label+' · '+labels[j],f(x,4)+' W'])
    }
  }
  if(route===LLC&&llcMode==='tank')rows.push(...edgeRows());
  return rows;
}
function load(id) {
  const route=routeFor(id);
  if(!route||!set(route,presets[id]))return false;
  if(location.hash!=='#/'+route)location.hash='#/'+route;
  window.PE5?.track?.('preset_loaded',{tool_id:route,preset_id:id});
  return true;
}
function metrics(rows) {
  return rows.map(([label,val])=>`<div><small>${label}</small><strong>${val}</strong></div>`).join('');
}
function edgeRows() {
  const v=read(LLC);if(!v)return [];
  const m=boundary(v);
  return [[t('零相角邊界','Zero phase'),f(m.edge)+' kHz'],[t('頻率裕量','Margin'),signed(m.margin)+' kHz'],
          ['Gain ×',f(m.gain,4)],['dM / kHz',f(m.slope,5)]];
}
function mount(id,before,html) {
  const root=document.createElement('div');
  root.id=id;root.className='v5l';root.setAttribute('data-no-i18n','');root.innerHTML=html;
  before.before(root);return root;
}
function changed(route) {
  document.dispatchEvent(new CustomEvent('v5:calc',{detail:{tool_id:route}}));
}

// Charge balance and capacitor stress are independent of the FHA gain calculation.
const extras={
  cr:{title:t('Cr 電壓應力','Cr stress'),defaults:crCase,
    labels:['Vbus (V)','fs (kHz)','Cr (nF)','Irms (A)'],
    note:t('50% 占空比半橋，偏壓為 Vbus / 2。假設槽電流為正弦波，Vac,rms = Irms / (2π fs Cr)。忽略寄生與諧波。','50% duty half bridge with Vbus / 2 bias. Vac,rms = Irms / (2π fs Cr) assumes sinusoidal tank current and excludes parasitics and harmonics.')},
  zvs:{title:t('ZVS 電荷裕量','ZVS margin'),defaults:zvsCase,
    labels:['Vbus (V)','Qoss (nC)','Cstray (pF)','Iedge (A)','td (ns)'],
    note:t('Qreq = 2 Qoss + Cstray Vbus。每顆 Qoss 須依母線電壓更新。假設電流方向正確且恆定，電荷足夠仍須驗證波形。','Qreq = 2 Qoss + Cstray Vbus. Update Qoss per switch when the bus voltage changes. Assumes constant current of correct polarity. Check both switching edges even with charge to spare.')}
};
function showMode(mode){
  llcMode=mode;
  const inTank=mode==='tank';
  el(LLC).querySelector('.pe-lab-grid').hidden=!inTank;
  el(LLC).querySelector('.pe-disclosure').hidden=!inTank;
  for(const name of Object.keys(extras))el('v5l-'+name).hidden=name!==mode;
  for(const b of el('v5l-llc').querySelectorAll('[data-v5l-mode]'))b.setAttribute('aria-pressed',String(b.dataset.v5lMode===mode));
  drawLlc();
}
function drawLlc(){
  const mode=llcMode;
  if(mode==='tank'){el('v5l-edge').innerHTML=metrics(edgeRows());return}
  const dest=el('v5l-'+mode+'-values'), v=read(mode);
  if(!v){dest.textContent=invalid;return}
  if(mode==='cr'){
    const x=crStress(v);
    dest.innerHTML=metrics([['Vmax',f(x.max)+' V'],['Vmin',f(x.min)+' V'],['Vrms',f(x.rms)+' V'],['Vac,rms',f(x.ac)+' V']]);
  }else{
    const x=zvs(v);
    dest.innerHTML=metrics([['Qreq',f(x.required)+' nC'],['Imin',f(x.current)+' A'],['ΔQ',signed(x.margin)+' nC'],['tmin',x.time==null?'—':f(x.time)+' ns']]);
  }
}
function initLlc(){
  const grid=el(LLC).querySelector('.pe-lab-grid');
  const options=[['tank',t('諧振增益','Tank gain')],['cr',extras.cr.title],['zvs',extras.zvs.title]];
  const checks=Object.entries(extras).map(([mode,item])=>`<div id="v5l-${mode}" class="v5l-check" hidden>
    <div class="v5l-form">${Object.entries(item.defaults).map(([key,v],i)=>`<label>${item.labels[i]}
      <input type="number" step="any" required inputmode="decimal" min="${['fs','td','cr','vbus'].includes(key)?'0.001':'0'}" max="1000000" id="v5l-${mode}-${key}" value="${v}"></label>`).join('')}</div>
    <div id="v5l-${mode}-values" class="v5l-values" aria-live="polite"></div>
    <p>${item.note}</p><button type="button" data-v5l-default="${mode}">${t('重設','Reset')}</button></div>`).join('');
  const root=mount('v5l-llc',grid,`<div class="v5l-tools">
    ${options.map(([mode,name])=>`<button type="button" data-v5l-mode="${mode}">${name}</button>`).join('')}</div>${checks}`);
  mount('v5l-edge',el('llc-chart'),'').classList.add('v5l-values');
  root.addEventListener('input',drawLlc);
  root.addEventListener('click',e=>{
    const mode=e.target.dataset.v5lMode, reset=e.target.dataset.v5lDefault;
    if(mode)showMode(mode);
    if(reset){set(LLC,{mode:reset,...extras[reset].defaults});changed(LLC)}
  });
  for (const type of ['input','click','keydown']) el('llc-controls').addEventListener(type,drawLlc);
  showMode('tank');
}
function chart(a,b){
  const xmax=Math.max(500,...cases.map(v=>Math.ceil(v.freq/100)*100));
  const samples=cases.map(v=>Array.from({length:101},(_,i)=>{
    const x=1+(xmax-1)*i/100;
    return [x,loss(v,x).eta];
  }));
  const eta=samples.flat().map(p=>p[1]);
  const min=Math.min(...eta),max=Math.max(...eta), pad=Math.max(.1,(max-min)*.1);
  const lo=Math.max(0,min-pad),hi=Math.min(100,max+pad);
  const X=x=>47+(x-1)*302/(xmax-1),Y=y=>130-102*(y-lo)/(hi-lo);
  const axis=Array.from({length:5},(_,i)=>{
    const y=lo+(hi-lo)*i/4,x=i*xmax/4;
    return `<path d="M47 ${Y(y)}H349 M${X(x)} 28V130" stroke="#243243" fill="none"/>
      <text x="40" y="${Y(y)+4}" text-anchor="end">${f(y,hi-lo>=8?1:2)}</text>
      <text x="${X(x)}" y="148" text-anchor="middle">${x||1}</text>`;
  }).join('');
  const traces=samples.map((pts,i)=>{
    const cx=X(cases[i].freq),cy=Y(i?b.eta:a.eta);
    return `<g stroke="${accents[i]}" fill="none"><polyline stroke-width="2.1" stroke-dasharray="${i?'5 4':'none'}" points="${pts.map(([x,y])=>f(X(x))+','+f(Y(y))).join(' ')}"/>
       <path stroke-dasharray="2 3" d="M${cx} 130V${cy}"/>
       <circle cx="${cx}" cy="${cy}" r="${i?3:5}" fill="${i?accents[i]:'#080e16'}" stroke-width="1.8"/></g>`;
  }).join('');
  return `<svg viewBox="0 0 372 158" role="img" aria-label="${t('兩方案效率對頻率曲線','Efficiency vs frequency for A and B')}">
    <text x="8" y="14">η (%)</text><text x="349" y="14" text-anchor="end">fs (kHz)</text>${axis}${traces}</svg>`;
}
function drawLoss(){
  const value=read(LOSS);
  if(value)cases[active]=value;
  const results=cases.map(v=>loss(v)), [a,b]=results;
  for(const [i,m] of results.entries()){
    const item=el('v5l-slot-'+i), isActive=active===i;
    item.setAttribute('aria-pressed',String(isActive));
    item.querySelector('span').textContent=isActive?t('編輯中','Editing'):t('點選編輯','Tap to edit');
    item.querySelector('strong').textContent=isActive&&!value?'—':f(m.eta)+'%';
    item.querySelector('small').textContent=isActive&&!value?t('輸入無效','Invalid inputs'):compact(cases[i].freq)+' kHz · '+f(m.total)+' W';
    item.disabled=!value&&!isActive;
  }
  for (const btn of el('v5l-loss').querySelectorAll('[data-v5l-f]'))btn.setAttribute('aria-pressed',String(+btn.dataset.v5lF===value?.freq));
  el('v5l-copy').textContent=t('複製 ','Copy ')+(active?'B → A':'A → B');
  el('v5l-copy').disabled=!value;
  el('v5l-edit').textContent=t('編輯方案 ','Editing ')+(active?'B':'A');
  const output=el('v5l-output');
  if(!value){output.textContent=invalid;return}
  const delta=b.parts.map((x,i)=>x-a.parts[i]);
  const driver=Math.max(...delta.map(Math.abs));
  const row=(v,i)=>{
    const max=Math.max(...v.parts);
    const names=max?v.parts.map((p,j)=>p===max?labels[j]:null).filter(Boolean):[];
    const name=names.length?names.join(t('、',', ')):'—';
    return `<div class="v5l-row"><b>${i?'B':'A'}</b>${name} <span>${names.length>1?t('各 ','each '):''}${f(max)} W</span></div>`;
  };
  output.innerHTML=`<div class="v5l-diff"><small>B − A</small><strong>${signed(b.eta-a.eta)} pp</strong>
    <strong>${signed(b.total-a.total)} W</strong></div>
    <div class="v5l-pair"><div class="v5l-graph">${chart(a,b)}</div><div class="v5l-table">
    <div class="v5l-caption">${t('主要損耗來源','Largest loss categories')}</div>
    ${row(a,0)}${row(b,1)}
    <div class="v5l-caption">${t('各項損耗變化','Change by category')} · B − A</div>
    ${delta.map((d,i)=>`<div class="v5l-row">${labels[i]}<i><em style="width:${driver?Math.abs(d)/driver*50:0}%;${d<0?'right':'left'}:50%;background:${accents[+(d>0)]}"></em></i><span>${signed(d)} W</span></div>`).join('')}
    </div></div>`;
}
function initLoss(){
  const grid=el(LOSS).querySelector('.pe-lab-grid');
  const root=mount('v5l-loss',grid,`<div class="v5l-switch">${['A','B'].map((slot,i)=>`<button type="button" id="v5l-slot-${i}" data-v5l-slot="${i}">
    <b>${slot}</b><span></span><strong></strong><small></small></button>`).join('')}</div>
    <div class="v5l-tools"><b id="v5l-edit"></b>${[100,200,500].map(n=>`<button type="button" data-v5l-f="${n}">${n} kHz</button>`).join('')}
    <button type="button" id="v5l-copy"></button></div><div id="v5l-output" aria-live="polite"></div>
    <p>${t('點選 A 或 B 後調整下方參數。實線為 A，虛線為 B，圓點標示各自工作頻率。掃頻只改變 fs，相同參數的曲線會重合。pp 表示百分點。','Select A or B to edit the inputs below. Solid A and dashed B show a frequency sweep. Dots mark operating points. Equal inputs apart from frequency produce overlapping curves. pp = percentage points.')}</p>`);
  root.addEventListener('click',e=>{
    const btn=e.target.closest('button');if(!btn)return;
    if(btn.dataset.v5lSlot!==undefined){
      if(active===+btn.dataset.v5lSlot)return;
      active=+btn.dataset.v5lSlot;
      set(LOSS,cases[active]);
    }else if(btn.id==='v5l-copy'){
      cases[1-active]={...cases[active]};drawLoss();changed(LOSS);
    }else if(btn.dataset.v5lF){
      const freq=+btn.dataset.v5lF;
      if(set(LOSS,{freq})){
        window.PE5?.track?.('preset_loaded',{tool_id:LOSS,preset_id:'frequency-'+freq+'khz'});
        changed(LOSS);
      }
    }
  });
  for (const type of ['input','click','keydown']) el('loss-controls').addEventListener(type,drawLoss);
  drawLoss();
}
function init(){
  if(!el('loss-controls')||!el('freq-manual')||!el('llc-controls')||!el('int-buck-design'))return;
  const id=presetAt(new URL(location.href));
  if(id==='llc-loss-500khz-1kw')cases[1]={...base};
  initLlc();initLoss();
  for(const route of [LLC,LOSS,BUCK]){
    const target=el(route).querySelector(route===BUCK?'.pe-note':'.v45-shortcuts');
    if(!target)continue;
    const link=document.createElement('a');
    link.className='v5l-examples';link.setAttribute('href','/tools/examples/');
    link.setAttribute('data-no-i18n','');
    link.textContent=t('12 組範例','12 examples')+' →';
    target.append(link);
  }
  window.V5Calc={get,set,load,summary,routeFor,presets};
  if(id)load(id);
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});
else init();
})();
