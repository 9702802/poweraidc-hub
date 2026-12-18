(function(){
'use strict';
const $=id=>document.getElementById('pe-'+id);
if(!$('lab')||$('lab').dataset.ready)return;
$('lab').dataset.ready='1';
const data=window.PELabData,solve=window.PELabModel.solve;
const colors=['#42d4e7','#f6cf58','#fb8c93','#9bd88b','#b9a4ff','#ffac65','#82aaff'];
let type='buck',phase=.10,playing=false,frame=0,last=0,point;
const defs=[['vin','輸入電壓 Vin','V',12,80,1,48],['d','Duty Cycle','%',5,80,1,25],['fs','切換頻率 fₛ','kHz',50,500,10,200],['l','電感 L','µH',5,100,1,10],['r','負載 R','Ω',1,100,1,6]];
$('params').innerHTML=defs.map(([id,name,unit,min,max,step,value])=>'<div class="pe-param"><label for="pe-in-'+id+'">'+name+'<output id="pe-val-'+id+'">'+value+' '+unit+'</output></label><input aria-label="'+name+'" id="pe-in-'+id+'" type="range" min="'+min+'" max="'+max+'" step="'+step+'" value="'+value+'"></div>').join('');
function get(id){return +$('in-'+id).value}
function update(){
 for(const [id, ,unit] of defs)$('val-'+id).textContent=get(id)+' '+unit;
 point=solve({type,vin:get('vin'),d:get('d')/100,fs:get('fs')*1000,l:get('l')*1e-6,r:get('r')});
 $('top-title').textContent=type==='buck'?'Buck Converter':'Boost Converter';
 $('mode').textContent=point.ccm?'CCM · 連續導通':'DCM · 不連續導通';
 for(const [id,v,u] of [['vo',point.vo,'V'],['di',point.delta,'A'],['pk',point.peak,'A'],['po',point.po,'W']])$(id).textContent=v.toFixed(2)+' '+u;
 drawLab();
}
function canvas(id){
 const el=$(id);if(!el)return null;const w=el.clientWidth,h=el.clientHeight,dpr=Math.min(2,window.devicePixelRatio||1);
 if(!w||!h)return null;
 if(el.width!==Math.round(w*dpr)||el.height!==Math.round(h*dpr)){el.width=Math.round(w*dpr);el.height=Math.round(h*dpr)}
 const ctx=el.getContext('2d');ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,w,h);
 return {ctx,w,h}
}
function line(c,pts,color='#546879',width=1){c.beginPath();c.strokeStyle=color;c.lineWidth=width;pts.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.stroke()}
function txt(c,s,x,y,color='#a4b6c5',size=11,align='left'){c.fillStyle=color;c.font=size+'px system-ui';c.textAlign=align;c.fillText(s,x,y)}
function schematic(){
 const cv=canvas('schematic');if(!cv)return;const {ctx:c,w,h}=cv,cx=w/340,cy=h/170;
 c.save();c.scale(cx,cy);const active=point.sample(phase).state;const A='#42d4e7',I='#677c8e',go=active==='ON'?A:I,off=active==='OFF'?(type==='buck'?A:colors[1]):I;
 const wire=(p,k=I)=>line(c,p,k,2.2);
 const src=28,sw=105,l1=type==='buck'?145:55,l2=type==='buck'?205:115,mid=type==='buck'?125:135,cap=255,load=310;
 function coil(x,y){c.beginPath();c.strokeStyle=type==='buck'?(active==='IDLE'?I:A):(active==='IDLE'?I:A);c.lineWidth=2.2;for(let i=0;i<4;i++)c.arc(x+7.5+i*15,y,7.5,Math.PI,0);c.stroke()}
 function diodeH(x,y,color){wire([[x-10,y-8],[x-10,y+8],[x+4,y],[x-10,y-8]],color);wire([[x+5,y-10],[x+5,y+10]],color)}
 function diodeV(x,y,color){wire([[x-8,y+9],[x+8,y+9],[x,y-5],[x-8,y+9]],color);wire([[x-10,y-6],[x+10,y-6]],color)}
 function switchH(x,y,color,on){wire([[x-13,y],[x+13,on?y:y-13]],color);c.fillStyle=color;for(const xx of [x-13,x+13]){c.beginPath();c.arc(xx,y,2.7,0,7);c.fill()}}
 function switchV(x,y,color,on){wire([[x,y-13],[on?x:x+13,y+13]],color);c.fillStyle=color;for(const yy of [y-13,y+13]){c.beginPath();c.arc(x,yy,2.7,0,7);c.fill()}}
 wire([[src,42],[src,72]],go);wire([[src,104],[src,143],[load,143]],I);c.beginPath();c.arc(src,88,16,0,Math.PI*2);c.strokeStyle=go;c.stroke();txt(c,'+',src,85,'#eaf1f7',12,'center');txt(c,'−',src,98,'#eaf1f7',12,'center');
 if(type==='buck'){wire([[src,42],[sw-13,42]],go);switchH(sw,42,go,active==='ON');wire([[sw+13,42],[l1,42]],active==='IDLE'?I:A);coil(l1,42);wire([[l2,42],[load,42]],active==='IDLE'?I:A);wire([[mid,42],[mid,78]],off);diodeV(mid,88,off);wire([[mid,98],[mid,143]],off);txt(c,'S',sw,22,'#f6cf58',12,'center');txt(c,'D',mid+17,92,'#a4b6c5');}
 else{wire([[src,42],[l1,42]],active==='IDLE'?I:A);coil(l1,42);wire([[l2,42],[mid,42]],active==='IDLE'?I:A);wire([[mid,42],[mid,74]],go);wire([[mid,42],[175,42]],off);diodeH(185,42,off);wire([[190,42],[load,42]],off);switchV(mid,88,go,active==='ON');wire([[mid,101],[mid,143]],go);txt(c,'S',mid+18,90,'#f6cf58');txt(c,'D',185,22,'#a4b6c5',12,'center')}
 wire([[cap,42],[cap,79]],I);wire([[cap-11,79],[cap+11,79]],I);wire([[cap-11,87],[cap+11,87]],I);wire([[cap,87],[cap,143]],I);
 wire([[load,42],[load,65],[load-6,71],[load+6,79],[load-6,87],[load+6,95],[load-6,103],[load,109],[load,143]],'#a4b6c5');txt(c,'R',load+12,90);txt(c,'C',cap+15,87);txt(c,'L',l1+30,22,'#42d4e7',12,'center');txt(c,get('vin')+' V',src,19,'#f6cf58',12,'center');txt(c,point.vo.toFixed(1)+' V',load,22,'#f6cf58',12,'center');const paths=type==='buck'?(active==='ON'?[[[28,42],[310,42],[310,143],[28,143],[28,42]]]:active==='OFF'?[[[125,143],[125,42],[310,42],[310,143],[125,143]]]:[[[255,42],[310,42],[310,143],[255,143]]]):(active==='ON'?[[[28,42],[135,42],[135,143],[28,143],[28,42]],[[255,42],[310,42],[310,143],[255,143]]]:active==='OFF'?[[[28,42],[310,42],[310,143],[28,143],[28,42]]]:[[[255,42],[310,42],[310,143],[255,143]]]);
 for(const path of paths){const color=active==='OFF'?'#f6cf58':'#42d4e7';for(let i=1;i<path.length;i++){const [x,y]=path[i-1],[u,v]=path[i],len=Math.hypot(u-x,v-y);if(len<15)continue;const f=.15+.7*((phase*8+i*.23)%1),px=x+(u-x)*f,py=y+(v-y)*f,ang=Math.atan2(v-y,u-x);c.fillStyle=color;c.beginPath();c.moveTo(px+5*Math.cos(ang),py+5*Math.sin(ang));c.lineTo(px+4*Math.cos(ang+2.5),py+4*Math.sin(ang+2.5));c.lineTo(px+4*Math.cos(ang-2.5),py+4*Math.sin(ang-2.5));c.fill();}}
 txt(c,active==='ON'?'SW ON · L charging':active==='OFF'?'SW OFF · L discharging':'DCM · capacitor supplies load',170,162,'#42d4e7',11,'center');c.restore();
}
function wave(){
 const cv=canvas('wave');if(!cv)return;const {ctx:c,w,h}=cv,x0=55,x1=w-12,dx=x1-x0;const plots=[['PWM',p=>p.pwm,1,colors[1]],['iL (A)',p=>p.il,Math.max(point.peak,.01),colors[0]],['Vsw (V)',p=>p.vsw,Math.max(get('vin'),point.vo), '#95a7ff']];
 const rh=(h-24)/3;
 plots.forEach(([label,fn,max,color],i)=>{let y0=i*rh+8,y1=y0+rh-17;txt(c,label,2,y0+12,color);txt(c,max.toFixed(i?1:0),x0-5,y0+5,'#a4b6c5',10,'right');txt(c,'0',x0-5,y1,'#a4b6c5',10,'right');line(c,[[x0,y0],[x0,y1],[x1,y1]],'#31485a');line(c,[[x0,y0],[x1,y0]],'#263b4a');for(let j=0;j<=3;j++)line(c,[[x0+dx*j/3,y0],[x0+dx*j/3,y1]],'#263b4a');const pts=[];for(let j=0;j<=600;j++){let t=j/200;pts.push([x0+dx*t/3,y1-(y1-y0)*fn(point.sample(t===3?2.999999:t))/max])}line(c,pts,color,1.7);});
 for(let j=0;j<=3;j++)txt(c,(point.T*1e6*j).toFixed(1),x0+dx*j/3,h-4,'#a4b6c5',10,j===3?'right':'center');txt(c,'µs',2,h-4);let x=x0+dx*phase/3;line(c,[[x,4],[x,h-20]],'#f6cf58',1.5);
}
function drawLab(){if(!point)return;schematic();wave();const s=point.sample(phase);$('phase-value').textContent=(phase*point.T*1e6).toFixed(2)+' µs';$('sample').textContent='游標：'+(s.state==='ON'?'ON · 電感儲能':s.state==='OFF'?'OFF · 電感釋能':'DCM · 電容供電')+' · iL '+s.il.toFixed(2)+' A · Vsw '+s.vsw.toFixed(2)+' V · 平均 IL '+point.avg.toFixed(2)+' A';}
function changePhase(p){phase=p;$('phase').value=Math.floor(p*100);drawLab()}
$('phase').addEventListener('input',()=>{if(playing)toggle();changePhase(+$('phase').value/100)});
$('wave').addEventListener('pointerdown',e=>{const r=$('wave').getBoundingClientRect();if(playing)toggle();changePhase(Math.max(0,Math.min(.99,((e.clientX-r.left-55)/(r.width-67)*3)%1)))});
function animate(t){if(!playing||$('lab').hidden){frame=0;last=0;return;}if(last)changePhase((phase+Math.min(t-last,100)/Number($('speed').value))%1);last=t;frame=requestAnimationFrame(animate)}
function toggle(){playing=!playing;$('play').textContent=playing?'暫停相位':'播放相位';$('play').setAttribute('aria-pressed',String(playing));if(playing){last=0;if(!$('lab').hidden)frame=requestAnimationFrame(animate)}else{cancelAnimationFrame(frame);frame=0}}
$('play').addEventListener('click',toggle);
$('step').addEventListener('click',()=>{if(playing)toggle();const d=get('d')/100, state=point.sample(phase).state;changePhase(state==='ON'?d+point.off/2:state==='OFF'&&!point.ccm?(d+point.off+1)/2:d/2)});
for(const [id] of defs)$('in-'+id).addEventListener('input',update);
document.querySelectorAll('#pelab-v2 [data-top]').forEach(b=>b.addEventListener('click',()=>{type=b.dataset.top;phase=get('d')/200;$('phase').value=Math.floor(phase*100);document.querySelectorAll('#pelab-v2 [data-top]').forEach(k=>k.setAttribute('aria-pressed',String(k===b)));update()}));
window.PELabApplyBuck=function(values){
 if(!defs.every(([id])=>Number.isFinite(values[id])&&values[id]>=.001&&values[id]<=1e6)||values.d>=100)return false;
 if(playing)toggle();type='buck';
 for(const [id,,,min,max,step] of defs){const el=$('in-'+id);el.min=Math.min(min,values[id]);el.max=Math.max(max,values[id]);el.step='any';el.value=values[id];}
 document.querySelectorAll('#pelab-v2 [data-top]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.top===type)));
 phase=values.d/200;$('phase').value=Math.floor(phase*100);update();return true;
};
$('reset').addEventListener('click',()=>{if(playing)toggle();for(const [id,,,min,max,step,value] of defs){const el=$('in-'+id);el.min=min;el.max=max;el.step=step;el.value=value;}type='buck';document.querySelectorAll('#pelab-v2 [data-top]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.top===type)));phase=.10;$('phase').value=10;update()});
function download(name,rows){const csv='\uFEFF'+rows.map(r=>r.map(x=>'"'+String(x??'').replace(/"/g,'""')+'"').join(',')).join('\r\n');const u=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));const a=document.createElement('a');a.href=u;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),1000)}
$('csv').addEventListener('click',()=>{const rows=[['topology','mode','Vin_V','D','fs_Hz','L_H','R_ohm','time_s','PWM','IL_A','Vsw_V']];for(let i=0;i<=300;i++){const s=point.sample(i/100);rows.push([type,point.ccm?'CCM':'DCM',get('vin'),get('d')/100,get('fs')*1e3,get('l')*1e-6,get('r'),i*point.T/100,s.pwm,s.il,s.vsw])}download('pelab-waveforms.csv',rows)});
const selected=new Set(data.slice(0,2).map(d=>d.id));const fmt=(v,u='')=>v==null?'—':v+u;
function selectedRows(){return data.filter(d=>selected.has(d.id))}
function table(){const query=$('search').value.trim().toLowerCase(),scope=$('scope').value,vendor=$('vendor').value,filtered=data.filter(d=>(!scope||d.scope===scope)&&(!vendor||d.vendor===vendor)&&[d.id,d.vendor,d.top,d.semi].join(' ').toLowerCase().includes(query));$('count').textContent=filtered.length+' 筆符合 · '+selected.size+' 筆已選取（篩選不取消選取）';$('rows').innerHTML=filtered.length?filtered.map(d=>'<tr><td><label><input aria-label="比較 '+d.id+'" type="checkbox" data-id="'+d.id+'" '+(selected.has(d.id)?'checked':'')+'></label></td><td><strong>'+d.id+'</strong><small>'+d.vendor+'</small></td><td>'+d.top+'<small>'+d.scope+' · '+d.semi+'</small></td><td>'+d.power/1000+' kW<small>'+d.vin+' → '+d.vout+'</small></td><td><span class="pe-eta">'+fmt(d.eta,'%')+'</span><small>'+d.kind+'</small></td><td><a target="_blank" rel="noopener" href="'+d.url+'">原廠頁</a>'+(d.report?'<small><a target="_blank" rel="noopener" href="'+d.report+'">測試報告</a></small>':'')+'</td></tr>').join(''):'<tr><td colspan="6">沒有符合條件的方案。</td></tr>'; $('rows').querySelectorAll('input').forEach(b=>b.addEventListener('change',()=>{b.checked?selected.add(b.dataset.id):selected.delete(b.dataset.id);$('count').textContent=filtered.length+' 筆符合 · '+selected.size+' 筆已選取';compare()}))}
function chart(id,series,hero=false){const cv=canvas(id);if(!cv)return;const {ctx:c,w,h}=cv,x0=40,x1=w-15,y0=25,y1=h-30,points=series.flatMap(d=>d.points);if(!points.length){txt(c,'所選方案沒有已整理的曲線數據',w/2,h/2,'#a4b6c5',13,'center');return}
 const xmax=Math.ceil(Math.max(...points.map(p=>p[0]))/500)*500,ymin=Math.floor(Math.min(...points.map(p=>p[1]))),ymax=Math.ceil(Math.max(...points.map(p=>p[1]))+.2);const X=v=>x0+(x1-x0)*v/xmax,Y=v=>y1-(y1-y0)*(v-ymin)/(ymax-ymin);
 for(let i=0;i<=4;i++){let v=ymin+(ymax-ymin)*i/4,y=Y(v);line(c,[[x0,y],[x1,y]],'#2b4152');txt(c,v.toFixed(1),x0-5,y+4,'#a4b6c5',10,'right')}
 for(let i=0;i<=4;i++){let v=xmax*i/4,x=X(v);line(c,[[x,y0],[x,y1]],'#243747');txt(c,(v/1000).toFixed(2),x,h-15,'#a4b6c5',10,i===4?'right':'center')}
 txt(c,'η (%)',4,13,'#a4b6c5');txt(c,'Pout (kW)',x1,h-2,'#a4b6c5',10,'right');
 series.forEach(d=>{const color=colors[data.indexOf(d)];if(!d.points.length)return;line(c,d.points.map(([p,e])=>[X(p),Y(e)]),color,2);d.points.forEach(([p,e])=>{c.beginPath();c.arc(X(p),Y(e),3.2,0,7);c.fillStyle=color;c.fill()})});if(hero)txt(c,'98.10% peak',w-18,14,colors[1],13,'right')}
function compare(){const rows=selectedRows();$('compare').innerHTML=rows.length?'<div class="pe-compare-grid">'+rows.map(d=>'<article class="pe-design"><b>'+d.id+'</b><dl><dt>峰值 η</dt><dd>'+fmt(d.eta,'%')+' · '+d.scope+'</dd><dt>頻率 (kHz)</dt><dd>'+fmt(d.freq)+'</dd><dt>密度 (W/in³)</dt><dd>'+(d.id==='PMP20978'?'>140':fmt(d.density))+'</dd><dt>曲線點數</dt><dd>'+d.points.length+'</dd></dl><p class="pe-note">'+d.condition+'</p></article>').join('')+'</div>':'<p class="pe-note">勾選上方任一方案即可比較。</p>';$('legend').innerHTML=rows.map(d=>'<span style="--series:'+colors[data.indexOf(d)]+'">'+d.id+(d.points.length?'':'（無曲線）')+'</span>').join('');$('export').disabled=!rows.length;chart('bench-chart',rows)}
for(const id of ['search','scope','vendor'])$(id).addEventListener(id==='search'?'input':'change',table);
$('clear').addEventListener('click',()=>{for(const id of ['search','scope','vendor'])$(id).value='';table()});
$('export').addEventListener('click',()=>download('pelab-benchmark.csv',[['Vendor','ID','Topology','Boundary','Rated W','Vin','Vout','Peak efficiency %','Metric','Frequency kHz','Density W/in3','Condition','Source','Report'],...selectedRows().map(d=>[d.vendor,d.id,d.top,d.scope,d.power,d.vin,d.vout,d.eta,d.kind,d.freq,d.density,d.condition,d.url,d.report])]));
function redraw(){drawLab();chart('hero-chart',[data[0]],true);chart('bench-chart',selectedRows())}
document.addEventListener('pelab:route',()=>{cancelAnimationFrame(frame);frame=0;last=0;redraw();if(playing&&!$('lab').hidden)frame=requestAnimationFrame(animate)});
update();table();compare();chart('hero-chart',[data[0]],true);if(!window.matchMedia('(prefers-reduced-motion: reduce)').matches)toggle();let resize;window.addEventListener('resize',()=>{clearTimeout(resize);resize=setTimeout(redraw,70)});
})();
