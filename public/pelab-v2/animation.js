(function(root){
'use strict';
const bip=t=>((t%1+1)%1)<.5?1:-1;
function timing(id,t,d=.4,phi=30,mode='buck'){
 t=(t%1+1)%1; const on=t<d, pulse=(t% .5)<d/2;
 if(id==='dab'||id==='clllc'){
  const a=bip(t),b=id==='dab'?bip(t-phi/360):bip(t),diff=a-b;
  return {levels:id==='dab'?[a,b,diff/2]:[a,0,0],labels:id==='dab'?['Bridge A','Bridge B','vL (matched buses)']:['Bridge A excitation','B bridge not solved','Tank not solved'],state:id==='dab'?(diff===0?'兩端橋電壓同極性':'漏感差動電壓 '+(diff>0?'正':'負')):'諧振激勵 '+(a>0?'正半週':'負半週'),active:diff!==0||id==='clllc'};
 }
 if(['npc','flying'].includes(id)){const k=d<=.5?2*d:2*d-1,high=t<k,low=d<=.5?0:.5;return {levels:[high?1:0,low+(high?.5:0),high?1:0],labels:['高電平區','vSW / Vin','狀態選擇'],state:'切換節點 '+(low+(high?.5:0))+' × Vin（平衡假設）',active:high}}
 if(['psfb','fullbridge','halfbridge','pushpull','llc'].includes(id)){
  const isLLC=id==='llc',a=t<.5?1:-1,v=isLLC?a:pulse?a:0;
  return {levels:[v,Math.abs(v),isLLC?1:pulse?1:0],labels:['一次側有效電壓（正規化）','整流電壓（理想）','有效區間標記'],state:v>0?'正向激磁 / 傳能':v<0?'負向激磁 / 傳能':'零電壓 / 續流示意',active:v!==0};
 }
 if(id==='four')id=mode==='buck'?'buck':'boost';
 let desc='',v=on?1:0,other=on?0:1;
 const texts={buck:['主開關 ON：電感儲能','主開關 OFF：電感續流、釋能'],boost:['主開關 ON：電感儲能','主開關 OFF：電感向負載釋能'],bb:['主開關 ON：電感儲能','主開關 OFF：電感向負輸出釋能'],sepic:['主開關 ON：L1/L2 電流上升','主開關 OFF：二極體導通、傳能'],cuk:['主開關 ON：輸入電感儲能、傳能電容供電','主開關 OFF：傳能電容補充電荷'],zeta:['主開關 ON：傳能及電感電流上升','主開關 OFF：二極體與輸出電感續流'],flyback:['主開關 ON：磁化電感儲能','主開關 OFF：二次側整流、釋能'],forward:['主開關 ON：直接傳能','主開關 OFF：輸出續流及磁通復位'],pfc:['高頻 ON：升壓電感儲能','高頻 OFF：向 DC bus 釋能']};
 desc=(texts[id]||['ON','OFF'])[on?0:1];
 return {levels:[v,other,on?1:-1],labels:['主 PWM（理想）','互補區間（非實際 gate）','區間符號（非 iL）'],state:desc,active:on};
}
root.PELabTiming={timing};if(typeof module!=='undefined'){module.exports={timing};return}
const $=id=>document.getElementById(id),host=$('eng-animation');if(!host)return;
const defs=root.PELabTopology.defs,sel=$('anim-top'),phase=$('anim-phase'),duty=$('anim-duty'),phi=$('anim-phi'),mode=$('anim-four'),svg=$('anim-plot'),play=$('anim-play');
sel.innerHTML=defs.map(d=>'<option value="'+d.id+'">'+d.name+'</option>').join('');
let running=false,last=0;
function render(){const id=sel.value,def=defs.find(x=>x.id===id),d0=+duty.value/100,d=id==='forward'?Math.min(.5,d0):d0,t=+phase.value/100,ph=+phi.value;const r=timing(id,t,d,ph,mode.value);
 $('anim-duty-label').hidden=['dab','clllc','llc'].includes(id);$('anim-phi-label').hidden=id!=='dab';$('anim-four-label').hidden=id!=='four';$('anim-duty-value').textContent=Math.round(d*100)+'%';$('anim-phi-value').textContent=ph+'°';$('anim-phase-value').textContent=phase.value+'%';
 $('anim-state').textContent=r.state;$('anim-flow').innerHTML=(def.nodes||(['buck','boost'].includes(id)?['DC input','Switch network','Inductor','Output']:['Bridge','Resonant tank','Transformer','Rectifier'])).map((n,i)=> (i?'<span class="eng-flow-arrow '+(r.active?'on':'off')+'">'+(id==='dab'&&ph<0?'←':'→')+'</span>':'')+'<div>'+n+'</div>').join('');const x=t=>160+t*540,Y=(v,i)=>72+i*74-v*22;let g='';
 for(let i=0;i<(id==='clllc'?1:3);i++){g+='<text x="8" y="'+(72+i*74)+'">'+r.labels[i]+'</text><path d="M160 '+Y(0,i)+'H700" stroke="#364c5d"/>';let pts=[];for(let j=0;j<=200;j++){const v=timing(id,j/200,d,ph,mode.value).levels[i];if(j)pts.push(x(j/200)+','+Y(Number(pts.prev),i));pts.push(x(j/200)+','+Y(v,i));pts.prev=v}g+='<polyline fill="none" stroke="'+['#42d4e7','#f2c85a','#9caec7'][i]+'" stroke-width="2.5" points="'+pts.join(' ')+'"/>'}g+='<path d="M'+x(t)+' 22V260" stroke="#fff" stroke-dasharray="4 4"/>';svg.innerHTML=g;$('anim-open').textContent='查看 '+def.name+' 原理 / 模型';}
for(const el of [sel,phase,duty,phi,mode])el.addEventListener('input',()=>{if(sel.value==='forward'&&+duty.value>50)duty.value=50;render()});
play.addEventListener('click',()=>{running=!running;play.textContent=running?'暫停':'播放';play.setAttribute('aria-pressed',String(running));last=0;if(running)requestAnimationFrame(tick)});
function tick(now){if(!running)return;if(host.closest('[data-pe-view]')?.hidden){running=false;play.textContent='播放';play.setAttribute('aria-pressed','false');return}if(!last)last=now;if(now-last>=45){phase.value=(+phase.value+1)%100;render();last=now}requestAnimationFrame(tick)}
$('anim-step').addEventListener('click',()=>{running=false;play.textContent='播放';play.setAttribute('aria-pressed','false');const start=+phase.value, id=sel.value, d=+duty.value/100, ph=+phi.value,md=mode.value,current=timing(id,start/100,d,ph,md).state;let n=1;while(n<100&&timing(id,((start+n)%100)/100,d,ph,md).state===current)n++;phase.value=(start+n)%100;render()});
$('anim-open').addEventListener('click',()=>root.PELabOpenTopology?.(sel.value));render();
})(typeof window==='undefined'?globalThis:window);
