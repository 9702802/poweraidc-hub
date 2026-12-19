(function(){'use strict';const $=id=>document.getElementById(id);if(!$('llc'))return;
const english=document.documentElement.dataset.lang==='en', txt=(zh,en)=>english?en:zh;
const englishLabels={n:'Identical switches N',irms:'RMS per device (A)',rd:'Hot Rds(on) (mΩ)',es:'Eon + Eoff / cycle (µJ)',vg:'Drive swing (V)',mag:'Magnetics (W)',other:'Other losses (W)',pout:'Output power (W)'};
const fields=(id,defs,fn)=>{
 const el=$(id),lab=id.split('-')[0], isLoss=lab==='loss';
 const steps={lm:.1,lr:.01,cr:.1,q:.001,fn:.001,n:1,irms:.1,rd:.1,es:.1,qg:.1,vg:.1,freq:1,mag:.1,other:.1,pout:10};
 const extraMax={pout:30000,irms:250,n:64,mag:1000,other:1000,es:1000,freq:3000};
 const rows=defs.map(([key,zh,min,max,step,initial])=>({key,label:english&&englishLabels[key]||zh,lo:key==='rd' ? 0.01 : min,hi:extraMax[key]||max,initial,step:steps[key]||step,span:max}));
 el.setAttribute('data-no-i18n','');
 el.innerHTML=`<div class="v45-controls-head"><b>${txt('設計參數','Parameters')}</b><button type="button" id="${lab}-reset">↺ ${txt('重設','Reset')}</button></div>`+
 rows.map(({key,label,lo,hi,initial,span})=>`<div class="v3-field v45-field"><label id="${key}-label" for="${key}-manual">${label}</label>
 <input type="number" inputmode="${key==='n'?'numeric':'decimal'}" autocomplete="off" aria-describedby="${key}-err" id="${key}-manual" min="${lo}" max="${hi}" step="${key==='n'?'1':'any'}" value="${initial}" title="${lo} – ${hi}" required>
 <input id="${key}" aria-labelledby="${key}-label" type="range" min="${lo}" max="${span}" step="${key==='n'?'1':'any'}" value="${initial}"><small id="${key}-err" role="alert" hidden></small></div>`).join('');
 function paint(){
  const values={};let valid=true;
  for(const {key,lo,hi,span} of rows){
   const input=$(key+'-manual'),r=$(key),v=input.valueAsNumber,err=$(key+'-err');
   const ok=Number.isFinite(v)&&v>=lo&&v<=hi&&(key!=='n'||Number.isInteger(v));
   input.setAttribute('aria-invalid',String(!ok));err.hidden=ok;
   if(!ok){
    err.textContent=(key==='n'?txt('請輸入整數 ','Whole number '):txt('有效範圍 ','Range '))+lo+' – '+hi;
    valid=false;continue;
   }
   err.textContent='';
   if(v>Number(r.max))r.max=Math.min(hi,Math.max(span,Math.ceil(v/span)*span));
   r.value=String(v);
   r.style.setProperty('--pct',100*(v-lo)/(Number(r.max)-lo)+'%');
   values[key]=v;
  }
  if(!valid){
   $(lab+'-results').innerHTML=`<span class="v45-alert" role="status">${txt('請修正標示欄位後繼續計算。','Correct the marked fields to resume.')}</span>`;
   $(lab+'-chart').innerHTML='';
   if(isLoss){$('loss-bars').innerHTML='';window.PELabLossCase=null}
   else $('llc-status').textContent='';
   return;
  }
  fn(values);
 }
 for(const {key,lo,hi,step} of rows){
  const input=$(key+'-manual'),r=$(key);
  const apply=v=>{input.value=String(Math.min(hi,Math.max(lo,+v.toFixed(7))));paint()};
  input.addEventListener('input',paint);
  r.addEventListener('input',()=>apply(Math.round(Number(r.value)/step)*step));
  const arrows=e=>{
   if(e.key==='Escape'&&e.currentTarget===input){input.value=r.value;paint();return}
   const direction={ArrowUp:1,ArrowRight:1,ArrowDown:-1,ArrowLeft:-1}[e.key];
   if(!direction||(e.currentTarget===input&&['ArrowLeft','ArrowRight'].includes(e.key)))return;
   e.preventDefault();apply(Number(r.value)+direction*step*(e.shiftKey?10:1));
  };
  r.addEventListener('keydown',arrows);input.addEventListener('keydown',arrows);
 }
 $(lab+'-reset').addEventListener('click',()=>{
  for(const {key,initial,span} of rows){$(key+'-manual').value=String(initial);$(key).max=span}
  paint();
 });
 paint()
};

const stats=(id,rows)=>$(id).innerHTML=rows.map(([k,v])=>`<div><small>${k}</small><strong>${v}</strong></div>`).join('');
function plot(id,series,xmin,xmax,ymax,xlabel,ylabel,marker){const X=x=>54+540*(x-xmin)/(xmax-xmin),Y=y=>260-225*y/ymax;let h='';for(let i=0;i<=5;i++){let x=xmin+(xmax-xmin)*i/5,y=ymax*i/5;h+=`<path d="M54 ${Y(y)}H594 M${X(x)} 35V260" stroke="#304455"/><text x="48" y="${Y(y)+4}" text-anchor="end">${y.toFixed(2)}</text><text x="${X(x)}" y="277" text-anchor="middle">${x.toFixed(1)}</text>`}h+=`<text x="54" y="20">${ylabel}</text><text x="594" y="295" text-anchor="end">${xlabel}</text>`;for(const [points,color] of series)h+=`<polyline fill="none" stroke="${color}" stroke-width="2.5" points="${points.map(([x,y])=>X(x)+','+Y(y)).join(' ')}"/>`;if(marker)h+=`<circle cx="${X(marker[0])}" cy="${Y(marker[1])}" r="5" fill="#ffda48"/>`;$(id).innerHTML=h}
function tank(x,k,q){const b=x*k, r=1/q, re=r*b*b/(r*r+b*b), im=r*r*b/(r*r+b*b), zi=x-1/x+im;return {gain:Math.hypot(re,im)/Math.hypot(re,zi),phase:Math.atan2(zi,re)*180/Math.PI}}
fields('llc-controls',[['lm','Lm (µH)',5,200,1,60],['lr','Lr (µH)',1,50,1,10],['cr','Cr (nF)',1,100,1,25],['q','Q',.1,1.5,.05,.4],['fn','fs / fr',.2,3,.01,1]],v=>{const k=v.lm/v.lr,fr=1/(2*Math.PI*Math.sqrt(v.lr*1e-6*v.cr*1e-9))/1000,z=tank(v.fn,k,v.q);const qs=[v.q*.5,v.q,v.q*1.5],curves=qs.map((q,i)=>[Array.from({length:281},(_,j)=>{const x=.2+j*.01;return [x,tank(x,k,q).gain]}),['#8498b0','#55dce9','#ffda48'][i]]);stats('llc-results',[['fr',fr.toFixed(1)+' kHz'],['Lm/Lr',k.toFixed(2)],['fs',(fr*v.fn).toFixed(1)+' kHz'],['Gain',z.gain.toFixed(3)],['Rac',(Math.sqrt(v.lr*1000/v.cr)/v.q).toFixed(2)+' Ω'],['阻抗相角',z.phase.toFixed(1)+'°']]);plot('llc-chart',curves,.2,3,Math.max(1.2,z.gain,...curves.flatMap(c=>c[0].map(p=>p[1])))*1.05,'fs / fr','Gain',[v.fn,z.gain]);$('llc-status').textContent=`灰 Q=${+qs[0].toFixed(5)} / 青 Q=${v.q} / 黃 Q=${+qs[2].toFixed(5)}。目前 ${z.phase>0?'感性':z.phase<0?'容性':'零相角'}；非 ZVS 判定。`});
fields('loss-controls',[['n','相同開關數 N',1,12,1,4],['irms','每顆全週期 RMS (A)',0,50,.5,10],['rd','熱態 Rds(on) (mΩ)',1,100,1,20],['es','每顆每週期 Eon+Eoff (µJ)',0,100,1,10],['qg','Qg (nC)',0,200,1,40],['vg','驅動擺幅 (V)',0,20,.5,10],['freq','fs (kHz)',20,1000,10,100],['mag','磁件損耗 (W)',0,100,1,8],['other','其他損耗 (W)',0,100,1,3],['pout','輸出功率 (W)',100,5000,100,1000]],v=>{const calc=f=>[v.n*v.irms**2*v.rd/1000,v.n*v.es*f/1000,v.n*v.qg*v.vg*f/1e6,v.mag,v.other],a=calc(v.freq),total=a.reduce((x,y)=>x+y,0);window.PELabLossCase={pout:v.pout,pin:v.pout+total,loss:total};stats('loss-results',[['總損耗',total.toFixed(2)+' W'],['估算效率',(100*v.pout/(v.pout+total)).toFixed(2)+'%']]);$('loss-bars').innerHTML=a.map((x,i)=>`<div class="v3-bar"><span>${['導通','切換','閘極驅動','磁件','其他'][i]} · ${x.toFixed(2)} W</span><div><i style="width:${total?100*x/total:0}%"></i></div></div>`).join('');const pts=Array.from({length:51},(_,i)=>{let f=20+i*(Math.max(1000,v.freq)-20)/50;return [f,calc(f).reduce((x,y)=>x+y,0)]});plot('loss-chart',[[pts,'#55dce9']],20,Math.max(1000,v.freq),Math.max(1,...pts.map(p=>p[1]))*1.1,'kHz','W',[v.freq,total])});
function bom(){const checked=[...document.querySelectorAll('#pe-rows input:checked')].map(e=>e.dataset.id);$('bom-list').innerHTML=window.PELabData.filter(d=>checked.includes(d.id)).map(d=>`<article class="pe-design"><b>${d.id}</b><p>${d.parts||'關鍵料號尚未核對'}</p><a href="${d.bom||d.url}" target="_blank" rel="noopener">${d.bom?'原廠 BOM PDF':'原廠設計文件入口'}</a></article>`).join('')||'請勾選目前列表中的方案。'};new MutationObserver(bom).observe($('pe-compare'),{childList:true});new MutationObserver(bom).observe($('pe-rows'),{childList:true});bom();
})();
