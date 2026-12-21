(function(){
'use strict';
const $=id=>document.getElementById(id),m=window.PELabTopology;
if(!$('topology-list')||!m)return;
const groups={all:'所有架構',noniso:'非隔離 DC-DC',iso:'隔離 DC-DC',bi:'雙向 DC-DC',ac:'AC-DC / PFC'};
const choices=m.defs;let chosen='bb',group='all';const state={};
function fieldDefs(d){
 if(d.mode==='clllc')return [['l1','Lr1 (µH)',1,50,.5,10],['c1','Cr1 (nF)',1,100,1,20],['l2','Lr2 (µH)',1,50,.5,10],['c2','Cr2 (nF)',1,100,1,20]];
 if(d.mode==='bridge')return [['vin','Vin (V)',12,800,1,100],['n','Np/Ns（有效一次：推挽單半繞組）',.25,20,.05,2],['duty','整流後有效 Duty (%)',5,90,1,40]];
 if(d.mode==='three')return [['vin','Vin (V)',12,800,1,100],['duty','Duty (%)',5,90,1,40]];
 if(d.mode==='dab')return [['vin','DC bus A (V)',12,800,1,400],['vout','DC bus B (V)',12,800,1,200],['n','變比 Np/Ns',.25,10,.05,2],['fs','切換頻率 (kHz)',20,500,5,100],['L','一次側串聯電感 (µH)',1,200,1,40],['phi','相移角 φ (°)',-90,90,1,30]];
 if(d.mode==='pfc')return [['vac','AC 輸入 RMS (V)',90,265,1,230],['bus','DC bus (V)',350,500,1,400],['angle','整流線週期相角 (°)',0,90,1,45],['power','理想輸出功率 (W)',100,6000,50,1000]];
 const isolated=['flyback','forward','psfb'].includes(d.mode);
 return [['vin','輸入電壓 Vin (V)',12,isolated?800:100,1,isolated?100:24],...(isolated?[['n','變比 Np/Ns',.25,20,.05,2]]:[]),['duty',d.mode==='psfb'?'有效 Duty Deff (%)':'Duty Cycle (%)',5,d.mode==='forward'?50:90,1,40]];
}
const info=(label,v)=>'<div><small>'+label+'</small><strong>'+v+'</strong></div>';
function list(){
 const q=$('topology-search').value.trim().toLowerCase();
 const rows=choices.filter(d=>(group==='all'||d.group===group)&&[d.name,d.zh,d.summary,groups[d.group]].join(' ').toLowerCase().includes(q));
 $('topology-count').textContent=rows.length+' / '+choices.length+' 個架構';
 $('topology-list').innerHTML=rows.map(d=>'<button type="button" class="t-card" data-topology="'+d.id+'" aria-pressed="'+(chosen===d.id)+'"><small>'+groups[d.group]+'</small><strong>'+d.name+'</strong><span>'+d.zh+'</span><p>'+d.summary+'</p></button>').join('')||'<p class="pe-note">沒有符合的架構。</p>';
}
function plot(d,p,r){
 const svg=$('topology-chart'),xkey=d.mode==='clllc'?'l1':d.mode==='dab'?'phi':d.mode==='pfc'?'angle':'duty',range=d.mode==='clllc'?[1,50]:d.mode==='dab'?[-90,90]:d.mode==='pfc'?[0,90]:[5,d.mode==='forward'?50:90];
 const vals=Array.from({length:101},(_,i)=>{const x=range[0]+(range[1]-range[0])*i/100;return [x,m.calculate(d.id,{...p,[xkey]:x}).value]});
 let ymin=Math.min(0,...vals.map(a=>a[1])),ymax=Math.max(0,...vals.map(a=>a[1]));if(ymin===ymax)ymax++;
 const x=v=>61+(v-range[0])/(range[1]-range[0])*475,y=v=>235-(v-ymin)/(ymax-ymin)*190;
 let h='';for(let i=0;i<=4;i++){let v=ymin+(ymax-ymin)*i/4,w=range[0]+(range[1]-range[0])*i/4;h+='<path d="M61 '+y(v)+'H536 M'+x(w)+' 45V235" stroke="#304455" fill="none"/><text x="54" y="'+(y(v)+4)+'" text-anchor="end">'+v.toFixed(1)+'</text><text x="'+x(w)+'" y="255" text-anchor="middle">'+w.toFixed(0)+'</text>'}
 h+='<text x="61" y="24">'+r.label+' ('+r.unit+')</text><text x="536" y="278" text-anchor="end">'+(xkey==='l1'?'Lr1 (µH)':xkey==='phi'?'φ (°)':xkey==='angle'?'θ (°)':'Duty (%)')+'</text><polyline fill="none" stroke="#42d4e7" stroke-width="3" points="'+vals.map(a=>x(a[0])+','+y(a[1])).join(' ')+'"/><circle cx="'+x(r.x)+'" cy="'+y(r.value)+'" r="5" fill="#f6cf58"/>';
 svg.innerHTML=h;
}
function update(d){
 const p=state[d.id];
 for(const [key] of fieldDefs(d)){const input=$('t-in-'+key);p[key]=Number(input.value);$('t-val-'+key).textContent=input.value}
 if(d.mode==='four')p.buckMode=$('t-buck-mode').value;
 try{const r=m.calculate(d.id,p);$('topology-result').innerHTML=info(r.label,r.value.toFixed(2)+' '+r.unit)+r.extra.map(v=>info(...v)).join('');$('topology-chart').hidden=false;plot(d,p,r);$('topology-error').textContent='';}
 catch(e){$('topology-result').innerHTML='';$('topology-chart').hidden=true;$('topology-error').textContent=e.message==='Invalid operation'?'超出理想模型範圍':e.message}
}
function open(id){
 const d=choices.find(x=>x.id===id);if(!d)return;chosen=id;list();
 $('topology-title').textContent=d.name+' · '+d.zh;$('topology-summary').textContent=d.summary;
 $('topology-source').href=d.source;$('topology-source').textContent='原廠技術資料';
 const content=$('topology-detail');
 if(d.mode==='existing'){content.innerHTML='<p class="pe-note">此架構已有專屬互動實驗室，可前往操作電路波形或增益曲線。</p><a class="pe-primary" id="t-existing-link" href="'+d.link+'">開啟 '+d.name+' 實驗室</a>';if(d.id==='llc'){
 const a=document.createElement('a');a.className='pe-primary';a.id='cl-transfer';a.href='#/pe-lab';a.setAttribute('data-no-i18n','')
 a.textContent=document.documentElement.dataset.lang==='en'?'LLC waveforms →':'LLC 即時波形 →'
 a.addEventListener('click',()=>window.PE47load(d.id));content.append(' ',a)
 }else $('t-existing-link').addEventListener('click',()=>window.PE47load(d.id));return}
 if(!state[d.id])state[d.id]=Object.fromEntries(fieldDefs(d).map(([k,,,,,def])=>[k,def]));
 const p=state[d.id];content.innerHTML='<div class="t-anatomy" aria-label="功能方塊示意">'+d.nodes.map((n,i)=>(i?'<span aria-hidden="true">›</span>':'')+'<div>'+n+'</div>').join('')+'</div><p class="pe-note">功能方塊示意，非完整接線原理圖。</p><div class="t-principle"><article><strong>'+ (d.mode==='four'?'Buck 區':['dab','clllc'].includes(d.mode)?'正向':'工作區間 A')+'</strong><p>'+d.on+'</p></article><article><strong>'+(d.mode==='four'?'Boost 區':['dab','clllc'].includes(d.mode)?'反向':'工作區間 B')+'</strong><p>'+d.off+'</p></article></div><div class="pe-lab-grid t-calc"><div class="pe-panel"><strong>理想解析試算</strong><p class="t-eq">'+d.eq+'</p><div id="topology-controls">'+(d.mode==='four'?'<label>工作區 <select id="t-buck-mode"><option value="buck">Buck</option><option value="boost">Boost</option></select></label>':'')+fieldDefs(d).map(([key,label,min,max,step])=>'<div class="pe-param"><label for="t-in-'+key+'">'+label+'<output id="t-val-'+key+'"></output></label><input id="t-in-'+key+'" type="range" min="'+min+'" max="'+max+'" step="'+step+'" value="'+p[key]+'"></div>').join('')+'</div></div><div class="pe-panel"><div id="topology-result" class="v3-results"></div><p id="topology-error" role="status"></p><svg id="topology-chart" viewBox="0 0 555 285" role="img" aria-label="理想模型參數掃描"></svg><p class="pe-note">曲線為固定其他參數的理想解析試算，不是實測或開關波形。</p></div></div><div class="t-principle"><article><strong>適合的應用</strong><p>'+d.fit+'</p></article><article><strong>設計取捨</strong><p>'+d.tradeoff+'</p></article></div><p class="pe-note">n = Np/Ns。理想穩態、忽略損耗與寄生；CCM 是否成立須依負載、電感及頻率另行檢查，不提供元件額定或安全保證。DAB、CLLLC 與 PFC 使用各自專用理想模型。</p>';
 const link=document.createElement('a')
 link.className='pe-primary';link.href='#/pe-lab';link.id='cl-transfer'
 link.textContent=document.documentElement.dataset.lang==='en'?'Open in live circuit lab →':'帶入即時電路實驗室 →'
 link.setAttribute('data-no-i18n','')
 link.addEventListener('click',()=>{
  const input={...p}
  if(p.duty!==undefined)input.d=p.duty
  if(p.L!==undefined)input.l=p.L
  if(p.buckMode)input.region=p.buckMode
  if(p.n)input.n=1/p.n
  if(d.id==='psfb')input.phi=p.duty*1.8
  window.PE47load(d.id,input)
 })
 content.append(link)
 if(d.mode==='four')$('t-buck-mode').value=p.buckMode||'buck';
 $('topology-controls').addEventListener('input',()=>update(d));$('topology-controls').addEventListener('change',()=>update(d));update(d);
}
$('topology-groups').innerHTML=Object.entries(groups).map(([id,label])=>'<button type="button" class="pe-secondary" data-group="'+id+'" aria-pressed="'+(id===group)+'">'+label+'</button>').join('');
$('topology-groups').addEventListener('click',e=>{const b=e.target.closest('[data-group]');if(!b)return;group=b.dataset.group;for(const k of $('topology-groups').querySelectorAll('button'))k.setAttribute('aria-pressed',String(k===b));list()});
$('topology-search').addEventListener('input',list);
$('topology-list').addEventListener('click',e=>{const b=e.target.closest('[data-topology]');if(b)open(b.dataset.topology)});
window.PELabOpenTopology=id=>{group='all';$('topology-search').value='';for(const k of $('topology-groups').querySelectorAll('button'))k.setAttribute('aria-pressed',String(k.dataset.group==='all'));open(id)};
open(chosen);
})();
