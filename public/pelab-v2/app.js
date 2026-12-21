(function(){
'use strict';
const $=id=>document.getElementById('pe-'+id);
if(!$('lab')||$('lab').dataset.ready)return;
$('lab').dataset.ready='1';
const data=window.PELabData;
const colors=['#42d4e7','#f6cf58','#fb8c93','#9bd88b','#b9a4ff','#ffac65','#82aaff'];
function canvas(id){
 const el=$(id);if(!el)return null;const w=el.clientWidth,h=el.clientHeight,dpr=Math.min(2,window.devicePixelRatio||1);
 if(!w||!h)return null;
 if(el.width!==Math.round(w*dpr)||el.height!==Math.round(h*dpr)){el.width=Math.round(w*dpr);el.height=Math.round(h*dpr)}
 const ctx=el.getContext('2d');ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,w,h);
 return {ctx,w,h}
}
function line(c,pts,color='#546879',width=1){c.beginPath();c.strokeStyle=color;c.lineWidth=width;pts.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.stroke()}
function txt(c,s,x,y,color='#a4b6c5',size=11,align='left'){c.fillStyle=color;c.font=size+'px system-ui';c.textAlign=align;c.fillText(s,x,y)}
function download(name,rows){const csv='\uFEFF'+rows.map(r=>r.map(x=>'"'+String(x??'').replace(/"/g,'""')+'"').join(',')).join('\r\n');const u=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));const a=document.createElement('a');a.href=u;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),1000)}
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
function redraw(){chart('hero-chart',[data[0]],true);chart('bench-chart',selectedRows())}
document.addEventListener('pelab:route',redraw);
table();compare();chart('hero-chart',[data[0]],true);let resize;window.addEventListener('resize',()=>{clearTimeout(resize);resize=setTimeout(redraw,70)});
})();
