'use strict';
/* PE.LAB 4.5 | Rack workbench. All values are illustrative. */
window.PERackUI=function({host,T,M,en,refs,paths,tabs,state,definitions,input,units,num,compact,pct,V,$,all}){
const R=window.PERack,P=window.PEPulse,key=k=>$('#ax-'+k);
const whole=['slots','failed','installed','reserveCount'];
const limits={
 slots:['每架槽數','Slots / shelf',1,1000,''],failed:['故障模組數','Failed modules',0,1e8,''],
 minutes:['目標時間','Target time',.001,1e4,'min'],unitKWh:['單顆儲能','Stored / BBU',.001,1e5,'kWh'],
 unitKW:['單顆輸出上限','Output / BBU',.001,1e5,'kW'],installed:['裝機數量','Installed units',0,1e9,''],
 usablePct:['可用 SOC 窗口','SOC window',.01,100],sohPct:['健康度 SOH','SOH',.01,100],
 etaPct:['BBU 路徑效率','BBU efficiency',.01,100],reserveCount:['備援顆數','Reserve units',0,1e5,''],
 stepPct:['負載增加','Load step',0,500],riseUs:['升降時間','Rise / fall',.001,1e6,'µs'],
 plateauUs:['高負載時間','Plateau',0,1e6,'µs'],delayUs:['電源延遲','Source delay',0,1e6,'µs'],
 rampUs:['平均時間窗','Averaging time',0,1e6,'µs'],capMF:['母線電容','Bus C',.001,1e6,'mF'],
 esrMOhm:['等效串聯電阻','ESR',0,1e4,'mΩ'],
 inletC:['進液溫度','Inlet',-50,150,'°C'],limitC:['回液上限','Return limit',-49,200,'°C'],
 capturePct:['液冷占比','Liquid share',0,100],flowLpm:['總流量','Flow',.01,1e6,'L/min'],
 cpKJ:['比熱容','Specific heat',.1,20,'kJ/kg·K'],rhoKgL:['密度','Density',.1,10,'kg/L'],
 dropKPa:['迴路壓降','Loop Δp',0,1e5,'kPa'],pumpPct:['泵總效率','Pump efficiency',.1,100],
 widthMM:['寬度 W','Width',1,1e4,'mm'],depthMM:['深度 D','Depth',1,1e4,'mm'],heightMM:['高度 H','Height',1,1e4,'mm'],massKg:['總質量','Mass',.001,1e5,'kg']
};
const defaults={...R.defaults.shelf,...R.defaults.bbu,...R.defaults.cool,...R.defaults.density,...P.defaults,reserveCount:1};
for(const [k,[zh,eng,min,max,u]] of Object.entries(limits)){
 definitions[k]=[T(zh,eng),min,max,whole.includes(k)?1:.1];units[k]=u??'%';input[k]=defaults[k]
}
const groups={shelf:['moduleKW','reduction','slots','failed'],bbu:['minutes','installed','unitKW','unitKWh','usablePct','sohPct','etaPct','reserveCount'],hold:['timeMs','backupPct','startV','endV','capReduction'],pulse:['stepPct','riseUs','plateauUs','delayUs','rampUs','capMF','esrMOhm'],cool:['inletC','limitC','capturePct','flowLpm','cpKJ','rhoKgL','dropKPa','pumpPct'],density:['widthMM','depthMM','heightMM','massKg']};
const group=k=>Object.keys(groups).find(g=>groups[g].includes(k));
const needed=k=>state.tab==='overview'?!!group(k)&&group(k)!=='hold':state.tab==='density'&&k==='moduleKW';
const isLab=()=>['overview','shelf','bbu','pulse','cool','density'].includes(state.tab);
const errorHint=k=>group(k)?(tabs[group(k)]||'Hold-up')+' · ':'';
function controls({fields}){
 return Object.entries(groups).map(([g,ks])=>`<div class="rk-group" data-group="${g}" hidden><div class="ax-rule"></div><h3>${g==='hold'?T('電容維持時間','Capacitor hold-up'):tabs[g]}</h3>${fields(ks)}</div>`).join('');
}
function select(){
 for(const el of all('[data-group]')){
  const g=el.dataset.group;
  el.hidden=!(g===state.tab||g==='hold'&&state.tab==='bbu'||g==='shelf'&&state.tab==='density');
 }
 for(const el of all('[data-group="shelf"] [data-row]'))el.hidden=state.tab==='density'&&el.dataset.row!=='moduleKW';
}
let metric,info,btn,switchTab,refresh,syncSlider,cleanup,last,baseline;
function deactivate(){cleanup?.();cleanup=null;last=null}
function reset(){baseline=null}
function notify(text){key('msg').textContent=text;key('msg').hidden=false}
function setup(api){
 ({metric,info,btn,switchTab,refresh,syncSlider}=api);
 key('file').addEventListener('change',async e=>{
  const file=e.target.files[0];e.target.value='';if(!file)return;
  try{
   if(file.size>32768)throw Error();
   const c=JSON.parse(await file.text());validate(c);
   for(const [k,v] of Object.entries(c.values)){key(k).value=v;syncSlider(k)}
   key('rail').value=c.railV;Object.assign(state,{path:c.path,railV:c.railV,spares:c.spares,focus:'vr'});
   baseline=null;switchTab(c.tab);notify(T('已載入本機設定。','Local settings loaded.'));
  }catch{notify(T('無法載入。請使用完整且有效的 PE.LAB 4.4 或 4.5 設定檔。','Use a complete, valid PE.LAB 4.4 or 4.5 settings file.'))}
 });
}
function validate(c){
 if(!['PELAB-RACK-4.4','PELAB-RACK-4.5'].includes(c.format)||typeof c.path!=='string'||typeof c.tab!=='string'||!Object.hasOwn(paths,c.path)||!Object.hasOwn(tabs,c.tab)||['cases','focus'].includes(c.tab)||!M.railOptions.includes(c.railV)||![0,1,2].includes(c.spares)||Object.keys(c.values).length!==Object.keys(definitions).length)throw Error();
 for(const [k,[,lo,hi]] of Object.entries(definitions)){
  const v=c.values[k];
  if(!Number.isFinite(v)||v<lo||v>hi||whole.includes(k)&&!Number.isInteger(v))throw Error();
 }
 if(c.values.limitC<=c.values.inletC||c.values.startV<=c.values.endV)throw Error();
}
function save(){
 const values=Object.fromEntries(all('[data-field]').map(el=>[el.dataset.field,el.valueAsNumber]));
 const {path,tab,railV,spares}=state,c={format:'PELAB-RACK-4.5',path,tab,railV,spares,values};
 try{validate(c)}catch{return notify(T('請先檢查所有分頁的欄位與溫度、電容電壓上下限。','Check all tabs, temperature limits and capacitor voltages.'))}
 const link=document.createElement('a'),url=URL.createObjectURL(new Blob([JSON.stringify(c,null,2)],{type:'application/json'}));
 link.href=url;link.download='PELAB-Rack-4.5.json';document.body.appendChild(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),2000);
}
const box=content=>`<div class="ax-panel ax-pad rk-box">${content}</div>`;
const row=(label,value)=>`<div class="rk-row"><span>${label}</span><b>${value}</b></div>`;
const stats=(...s)=>'<div class="ax-auxstats">'+s.join('')+'</div>';
const m=(z,e,v,u='',cl='')=>metric(T(z,e),v,u,cl);
const sign=(ok,yes,no)=>`<p class="rk-note ${ok?'':'rk-warn'}">${ok?yes:no}</p>`;
const bar=(label,v,limit,unit,color='#60dce9')=>`<div class="rk-bar">${row(label,compact(v)+' / '+compact(limit)+' '+unit)}<div><i style="width:${Math.min(100,100*v/limit)}%;background:${color}"></i></div></div>`;
const cmd=(rk,label)=>btn('data-rk="'+rk+'"',label,'rk-btn');
const jump=(tab,label)=>btn('data-open="'+tab+'"',label+' →','rk-btn');
function source(g){
 const ref=window.PERackRefs.find(r=>r.group===g);
 return box(`<a class="rk-ref" target="_blank" rel="noopener noreferrer" href="${ref.url}">${ref.vendor} · ${ref.title} ↗</a><p class="ax-muted">${ref[en?'en':'zh']}</p>`)
}
function render(a,p){
 const t=state.tab,first=a.stages[0],demandKW=first.poutKW,railV=first.vout;
 const show=k=>t===k||t==='overview';
 const s=show('shelf')&&R.shelf({demandKW,moduleKW:p.moduleKW,deratePct:p.reduction,slots:p.slots,failed:p.failed,spares:state.spares,etaPct:first.etaPct});
 const b=show('bbu')&&R.bbu({...p,demandKW,spares:p.reserveCount});
 if(t==='bbu'&&p.startV<=p.endV)throw Error(T('電容起始電壓須高於截止電壓。','Initial capacitor voltage must exceed cutoff.'));
 const h=t==='bbu'&&M.hold({powerKW:demandKW,timeMs:p.timeMs,startV:p.startV,endV:p.endV,etaPct:p.backupPct,deratePct:p.capReduction});
 const q=show('pulse')&&P.solve({...p,baseKW:demandKW,railV});
 if(show('cool')&&p.inletC>=p.limitC)throw Error(T('液冷 · 回液上限須高於進液溫度。','Cooling · Return limit must exceed inlet.'));
 const c=show('cool')&&R.cool({...p,heatKW:first.pinKW});
 const d=show('density')&&R.density({...p,powerKW:p.moduleKW});
 last={p,s,b,h,q,c,d,demandKW,railV,heatKW:first.pinKW};
 const ctx=`<div class="rk-bound"><span>${T('第一級輸出','First stage output')}</span><b>${railV} V　${num(demandKW,3)} kW</b><span>${compact(first.outA)} A</span></div>`;
 let output='';
 if(t==='overview')output=overview(a);
 if(t==='shelf')output=shelf();
 if(t==='bbu')output=bbu();
 if(t==='pulse')output=pulse();
 if(t==='cool')output=cooling();
 if(t==='density')output=density();
 const work=key('work');
 work.innerHTML=(t==='overview'?'':ctx)+output+(t==='overview'?'':source(t));
 if(t==='pulse'&&!q.invalid)cleanup=window.PEPulseScope($('#rk-scope'),q,en);
}
function overview(a){
 const {s,b,q,c,d,p,railV,demandKW}=last;
 const parts=[
 ['shelf',T('電源架','Power shelf'),s.installed+T(' 顆',s.installed===1?' unit':' units'),(s.canSupply?T('故障後餘量 ','Margin '):T('缺口 ','Shortfall '))+num(Math.abs(s.marginKW))+' kW',s.canSupply],
 ['pulse',T('GPU 動態','GPU transient'),q.invalid?'—':num(q.minV,3)+' V',q.invalid?T('超出模型範圍','Out of range'):T('峰值 ','Peak ')+compact(q.peakA)+' A',!q.largeSignal&&!q.invalid],
 ['bbu',T('電池備援','BBU'),compact(b.afterMin)+' min',T('移除 '+p.reserveCount+' 顆後','After losing '+p.reserveCount+(p.reserveCount===1?' unit':' units')),b.afterMeetsTarget],
 ['cool',T('回液溫度','Return fluid'),num(c.outletC,1)+' °C',(c.withinLimit?num(p.flowLpm,2)+' L/min':T('超出上限 ','Over by ')+num(-c.marginC)+' °C'),c.withinLimit],
 ['density',T('模組密度','Power density'),compact(d.kWPerL)+' kW/L',compact(d.wPerIn3)+' W/in³',true]
 ];
 const card=([id,name,value,note,ok],i)=>btn('data-open="'+id+'"',`<span class="rk-index">0${i+1}</span><span class="rk-name">${name}<small>${note}</small></span><strong>${value}</strong><span class="rk-arr">›</span>`,'rk-part'+(ok?'':' rk-hot'));
 return `<div class="ax-panel rk-hero">
 <div class="rk-deck"><div class="rk-map"><span>${a.busV} V → ${railV} V</span><img src="${window.PERackArt()}" alt="${T('機櫃示意圖','Illustrative rack')}"><small>${T('母線輸出','Bus output')} · ${num(demandKW)} kW</small></div>
 <div class="rk-parts">${parts.map(card).join('')}</div></div>
 <div class="rk-totals">${m('電源端輸入','Source',num(a.sourceKW,3),'kW')+m('核心負載','Core load',num(a.loadKW),'kW')+m('整鏈效率','Efficiency',num(a.efficiencyPct),'%','ax-cyan')+m('總損耗','Total loss',compact(a.lossW),'W','ax-gold')}</div></div>
 <div class="rk-links">${jump('flow',T('檢查各級損耗','Stage losses'))+jump('compare',T('比較供電架構','Compare paths'))+jump('cases',T('查閱公開資料','References'))}</div>`;
}
function shelf(){
 const {s,p,demandKW}=last;
 const chips=[0,1,2].map(v=>btn('data-spares="'+v+'" aria-pressed="'+(state.spares===v)+'"',v?'N+'+v:'N')).join('');
 const count=Math.min(48,s.totalSlots);
 const slots=Array.from({length:count},(_,i)=>`<i class="${i>=s.installed?'empty':i>=s.online?'out':i>=s.required?'extra':''}">${i+1}</i>`).join('');
 return box(`<div class="ax-row"><h3>Power Shelf</h3><div class="ax-smalltabs">${chips}</div></div>
 ${stats(m('基本需求','Required',s.required),m('安裝總數','Installed',s.installed,'','ax-cyan'),m('所需架數','Shelves',s.shelves))}
 <div class="rk-slots" style="--cols:${Math.min(p.slots,6)}">${slots}</div>
 <small>${T('青色為供電模組，黃框為額外模組，紅色為故障，虛線為空槽。','Cyan for running, amber for extra, red for failed, dashed for empty.')} ${s.totalSlots>48?T('只顯示前 48 槽。','First 48 slots shown.'):''}</small>
 ${row(T('在役 / 裝機 / 總槽數','Online / installed / slots'),s.online+' / '+s.installed+' / '+s.totalSlots)}
 ${bar(T('故障後可供 / 所需','Available / demand'),s.availableKW,demandKW,'kW',s.canSupply?'#50dbdc':'#ff936e')}
 ${sign(s.canSupply,T('仍可供電，餘量 ','Load covered. Margin ')+num(s.marginKW,3)+' kW',T('供電缺口 ','Shortfall ')+num(-s.marginKW,3)+' kW · '+T('少 ','Missing ')+s.shortfall+T(' 顆',s.shortfall===1?' module':' modules'))}
 <div class="rk-links">${(s.online&&p.failed<1e8?cmd('fail',T('模擬故障一顆','Fail one more')):'')+cmd('restore',T('全部復原','Restore all'))+jump('density',T('檢查密度','Density'))}</div>`)+
 box(`<h3>${T('模組均流與損耗','Sharing and loss')}</h3>${row(T('單顆降額後上限','Derated limit'),num(s.usableKW,3)+' kW')}
 ${row(T('正常時每顆','Per module'),num(s.perModuleKW,3)+' kW · '+pct(s.normalPct))}
 ${row(T('故障後每顆需求','Required per survivor'),s.online?num(s.perOnlineKW,3)+' kW · '+pct(s.afterPct):'—')}
 ${row(T('正常時前級輸入 / 損耗','Stage input / loss'),num(s.inputKW,3)+' kW / '+compact(s.lossW)+' W')}
 <p class="ax-muted">${T('N 為母線需求除以單顆降額後輸出，無條件進位。切換 N+X 會同時模擬失去 X 顆。所有在役模組均流，架數只反映槽位，未模擬整架掉電或瞬態過載。','N rounds demand / derated rating up. N+X also simulates losing X modules. All online modules share equally. Shelves only count slots. Whole-shelf loss and transient overload are excluded.')}</p>`);
}
function bbu(){
 const {b,h,p,demandKW}=last;
 const limiting={both:T('兩者相同','Both'),power:T('功率限制','Power'),energy:T('電量限制','Energy')}[b.limiter];
 return box(`<div class="ax-row"><h3>${T('電池備援','Battery backup')}</h3><b class="ax-cyan">${limiting}</b></div>
 ${stats(m('功率需求','By power',b.byPower),m('電量需求','By energy',b.byEnergy),m('含備援總數','With spares',b.recommended,'','ax-gold'))}
 ${bar(T('可供 / 需求功率','Power / required'),b.availableKW,demandKW,'kW')}
 ${bar(T('可用 / 需求電量','Energy / required'),b.availableKWh,b.neededKWh,'kWh','#ffd268')}
 ${row(T('單顆可用電量','Usable per unit'),compact(b.perUnitKWh*1000)+' Wh')}
 ${row(T('全數在役續航','Full fleet runtime'),num(b.runtimeMin)+' min')}
 ${row(T('移除 '+p.reserveCount+' 顆後','After losing '+p.reserveCount+(p.reserveCount===1?' unit':' units')),compact(b.afterKW)+' kW · '+num(b.afterMin)+' min')}
 ${sign(b.afterMeetsTarget,T('移除備援後仍可維持 ','After removal, target met for ')+p.minutes+' min',!b.afterCanSupply?T('移除備援後功率不足，無法帶動完整負載。','Remaining output cannot support full load.'):T('移除備援後電量不足，未達目標時間。','Remaining energy falls short of target runtime.'))}
 <div class="rk-links">${b.recommended<=1e9?cmd('size',T('套用 ','Fit ')+b.recommended+T(' 顆 BBU',b.recommended===1?' unit':' units')):''}${jump('pulse',T('查看瞬態','See transient'))}</div>
 ${info(T('如何估算續航','Runtime assumptions'),T('單顆可用電量 = 額定電量 × SOC 窗口 × SOH × 路徑效率。以直流輸出端連續功率與可用電量分別計算顆數，向上取整後取較大者。功率不足時滿載續航計為零。未含溫度、放電曲線與切換延遲。','Usable energy = stored energy × SOC window × SOH × path efficiency. Take the larger rounded-up unit count from DC output power and energy. Insufficient power gives zero full-load runtime. No thermal effects, discharge curves or transfer delays.'))}`)+
 box(`<h3>${T('切換空窗的電容需求','Capacitor hold-up')}</h3>${stats(m('釋放能量','Energy drawn',compact(h.storedJ),'J'),m('標稱電容','Nominal C',compact(h.nominalF*1000),'mF','ax-cyan'),m('截止電流','Cutoff',compact(h.endA),'A'))}
 <p class="ax-muted">${p.startV} → ${p.endV} V · ${p.timeMs} ms　C = 2Pt / [η (V₁² − V₂²) (1 − d)]</p>
 <p class="ax-muted">${T('等效電容經轉換級支應同一母線負載。電容電壓獨立設定，d 為容量折減率。不含 ESR、限流或控制延遲，與 BBU 續航分開估算。','Capacitor voltage is set independently. The converter supplies the same bus load. d is the capacitance loss fraction. ESR, current limits and controls are excluded. Separate from BBU runtime.')}</p>`);
}
function pulse(){
 const {p,q,railV}=last;
 return box(`<div class="ax-row"><h3>${T('GPU 負載脈衝','GPU load pulse')}</h3><div class="ax-smalltabs">${[25,50,100].map(v=>btn('data-rk="step'+v+'" aria-pressed="'+(v===p.stepPct)+'"','+'+v+'%')).join('')}</div></div>
 ${stats(m('尖峰功率','Peak power',compact(q.peakKW),'kW'),m('母線最低','Minimum',q.invalid?'—':num(q.minV,3),'V','ax-cyan'),m('最大壓降','Droop',q.invalid?'—':compact(q.droopV*1000),'mV','ax-gold'))}
 ${q.invalid?sign(false,'',T('模型算出非正電壓，已超出適用範圍。請增加電容或降低負載脈衝。','Model voltage reached zero or below. Increase C or reduce the step.')):q.largeSignal?sign(false,'',T('電壓偏差超過 10%，線性近似可信度下降。此門檻只用來提示模型限制。','Deviation exceeds 10%. The linear estimate becomes less reliable. This is a model warning.')):''}
 <div id="rk-scope" ${q.invalid?'hidden':''}></div>
 ${row(T('最大電流缺口','Peak deficit'),compact(q.maxDeficitA)+' A')}
 ${row(T('電荷缺口 / 電壓過衝','Charge deficit / overshoot'),compact(q.peakChargeMC)+' mC / '+(q.invalid?'—':compact(q.overshootV*1000)+' mV'))}
 <p class="ax-muted">${T('量測點為第一級輸出母線，非核心接腳。負載以額定電壓換算梯形電流。電源響應採延遲移動平均，未包含實際控制迴路、ESL、限流或保護。','At the first-stage bus, not the GPU pins. Trapezoidal current uses nominal voltage. Source response is a delayed moving average. No closed-loop dynamics, ESL, current limiting or protection.')}</p>
 ${info(T('壓降模型','Droop model'),`ΔI = Iload − Isource<br>V(t) = ${railV} V − ∫ΔI dt / C − ESR × ΔI<br><a target="_blank" rel="noopener noreferrer" href="https://www.ti.com/lit/an/snoa507/snoa507.pdf#page=3">TI · AN-1733 ↗</a>`)}`);
}
function cooling(){
 const {p,c,heatKW}=last;
 return box(`<div class="ax-row"><h3>${T('冷卻液熱平衡','Coolant heat balance')}</h3><small>${compact(heatKW)} kW</small></div>
 <div class="rk-loop"><div><small>${T('供液','Supply')}</small><b>${num(p.inletC,1)} °C</b></div><div><small>${compact(c.liquidKW)} kW</small><i></i><small>${compact(p.flowLpm)} L/min</small></div><div><small>${T('回液','Return')}</small><b>${num(c.outletC,1)} °C</b></div></div>
 ${stats(m('液溫上升','Rise',num(c.deltaC),'°C'),m('最低流量','Min. flow',compact(c.requiredLpm),'L/min','ax-cyan'),m('泵輸入','Pump input',compact(c.pumpW),'W','ax-gold'))}
 ${sign(c.withinLimit,T('回液溫度餘量 ','Return margin ')+num(c.marginC,3)+' °C',T('回液超過上限 ','Return exceeds limit by ')+num(-c.marginC)+' °C')}
 ${c.requiredLpm>0&&c.requiredLpm<=1e6?cmd('flow',T('套用最低流量','Apply minimum flow')):''}
 ${bar(T('液冷 / 總發熱','Liquid / total heat'),c.liquidKW,heatKW,'kW')}
 ${row(T('剩餘散熱需求','Remaining heat'),compact(c.airKW)+' kW')}
 ${row(T('質量流率','Mass flow'),num(c.massKgS,3)+' kg/s')}
 ${row(T('水力功率','Hydraulic power'),compact(c.hydraulicW)+' W')}
 <p class="ax-muted">${T('假設核心功率和櫃內轉換損耗全數變成熱，排除上游線損。泵耗另計。流量變更後，請依迴路特性更新壓降。','Core power and rack conversion losses become heat. Feed losses are excluded and pump input is separate. Update pressure drop for the new flow point.')}</p>
 ${info(T('計算方式與邊界','Equations and limits'),T('ΔT = Q液 / (ṁ cp)，泵輸入 = Δp × 體積流率 / 泵效率。採穩態單相定物性，不預測冷板溫差、晶片接面溫度或泵曲線。','ΔT = Qliquid / (ṁ cp). Pump input = Δp × volumetric flow / efficiency. Steady single-phase flow at fixed properties. No cold-plate gradient, junction temperature or pump curve.'))}`);
}
function density(){
 const {p,d}=last;
 const dimensions=x=>[x.widthMM,x.depthMM,x.heightMM].join(' × ')+' mm';
 const f=({p,d})=>`<small>${p.moduleKW} kW · ${dimensions(p)} · ${p.massKg} kg</small>`;
 const delta=(k,u)=>row(u,compact(baseline.d[k])+' → '+compact(d[k])+'　'+(d[k]>baseline.d[k]?'+':'')+pct(100*(d[k]/baseline.d[k]-1)));
 const w=p.widthMM,l=p.depthMM,h=p.heightMM,scale=Math.min(228/(w+l),95/(h+.28*w+.23*l));
 const x=w*scale,y=l*scale,z=h*scale,shape=`0 0, ${x} ${x*.28}, ${x+y} ${.28*x-.23*y}, ${y} ${-.23*y}`;
 return box(`<div class="ax-row"><h3>${T('模組外形與密度','Module envelope')}</h3>${jump('shelf',T('電源架','Shelf'))}</div>
 <div class="rk-model"><svg viewBox="0 0 260 120" role="img" aria-label="${dimensions(p)}"><g transform="translate(${(260-x-y)/2},${60-(z+.28*x-.23*y)/2})" stroke="#77d9eb" stroke-linejoin="round" stroke-width="1.2"><path d="M0 0 l${x} ${x*.28} v${z} l-${x} -${x*.28}Z" fill="#16485c"/><path d="M${x} ${x*.28} l${y} -${.23*y} v${z} l-${y} ${.23*y}Z" fill="#0a263c"/><polygon points="${shape}" fill="#27657b"/></g></svg>
 <div><b>${dimensions(p)}</b><small>W × D × H</small><strong>${num(d.volumeL,3)} L</strong><small>${compact(d.volumeIn3)} in³</small></div></div>
 ${stats(m('體積密度','Volumetric',compact(d.kWPerL),'kW/L','ax-cyan'),m('英制密度','Imperial',compact(d.wPerIn3),'W/in³'),m('比功率','Specific',compact(d.wPerKg),'W/kg','ax-gold'))}
 <p class="ax-muted">${T('使用電源架的單顆額定輸出與長方體包絡體積。比較時應統一機構、散熱器、連接器與外殼的計入範圍。','Uses one shelf module’s rated output and bounding box. Keep mechanical parts, cooling, connectors and casing consistent across designs.')}</p>
 <div class="rk-links">${cmd('pin',baseline?T('更新基準 A','Replace A'):T('設為基準 A','Set as A'))}${baseline?cmd('clear',T('清除基準','Clear A')):''}</div>
 ${baseline?`<div class="ax-rule"></div><h3>${T('基準 A 與目前設計 B','Baseline A vs current B')}</h3>A　${f(baseline)}<br>B　${f(last)}${delta('kWPerL','kW/L')+delta('wPerIn3','W/in³')+delta('wPerKg','W/kg')}`:`<small>${T('固定 A 後修改尺寸或額定輸出，即可比較兩個設計。','Pin A, then adjust dimensions or output to compare variants.')}</small>`}`);
}
function action(code){
 if(!last)return;
 const change=(k,v)=>{key(k).value=v;syncSlider(k)};
 if(code==='size')change('installed',last.b.recommended);
 if(code==='fail'&&last.s.online>0)change('failed',Math.min(+key('failed').max,last.s.installed,last.p.failed+1));
 if(code==='restore')change('failed',0);
 if(code==='flow')change('flowLpm',Math.max(.01,Math.ceil(last.c.requiredLpm*100)/100));
 if(code.startsWith('step'))change('stepPct',Number(code.slice(4)));
 if(code==='pin')baseline={p:{...last.p},d:{...last.d}};
 if(code==='clear')baseline=null;
 refresh();
}
function csv(){
 const {p,s,b,h,q,c,d,railV,demandKW,heatKW}=last;
 const rows=[[],['AIDC',state.tab],['outputRailV',railV],['demandKW',demandKW],['rackHeatKW',heatKW]];
 const add=(type,obj)=>{if(!obj)return;for(const [k,v] of Object.entries(obj))if(typeof v!=='function'&&!Array.isArray(v))rows.push([type,k,v??''])};
 const settings={...p,spares:state.spares};
 // The bypass has no intermediate rail. JSON retains the menu choice for
 // other paths, but only the actual 12 V output belongs in the case CSV.
 if(p.path==='bypass')delete settings.railV;
 add('settings',settings);
 add('shelf',s);add('bbu',b);add('hold',h);add('cool',c);add('density',d);
 if(d&&baseline){add('baseline',baseline.d);add('baselineInputs',Object.fromEntries(['moduleKW',...groups.density].map(k=>[k,baseline.p[k]])))}
 if(q){
  add('pulse',q);
  if(!q.invalid&&state.tab==='pulse'){
   const cols=['tUs','loadA','sourceA','deficitA','voltageV','capV','esrDropV','chargeMC'];
   rows.push([],cols,...q.samples.map(pt=>cols.map(k=>pt[k])));
  }
 }
 return rows;
}
return {whole,controls,setup,select,isLab,needed,errorHint,deactivate,render,csv,action,reset,save};
};
