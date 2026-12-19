/* PE.LAB 4.4 | Two synchronized traces and an exact, time-based probe. */
(function () {
  'use strict';

  function styleScope() {
    if (document.getElementById('pe-pulse-style')) return;
    const css=document.createElement('style');
    css.id='pe-pulse-style';
    css.textContent=`
#aidc .ps-wrap{container-type:inline-size;min-width:0;--ps-load:#61dfea;--ps-source:#ada6ff;--ps-rail:#ffd268}
#aidc .ps-readings{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:9px 6px;margin:0 0 12px}
#aidc .ps-stat{display:grid;gap:3px;min-width:0;line-height:1.3}
#aidc .ps-stat span{display:flex;align-items:center;gap:5px;color:#adbed1;font-size:12px}
#aidc .ps-stat b{font-size:clamp(14px,2.85cqi,18px);font-weight:640;letter-spacing:-.025em;overflow-wrap:anywhere}
#aidc .ps-stat i{width:15px;border-top:2px solid var(--ps-load)}
#aidc .ps-stat:nth-child(2) b{color:var(--ps-load)}
#aidc .ps-stat:nth-child(3) i{border-color:var(--ps-source);border-top-style:dashed}
#aidc .ps-stat:nth-child(3) b{color:var(--ps-source)}
#aidc .ps-stat:last-child i{border-color:var(--ps-rail)}
#aidc .ps-stat:last-child b{color:var(--ps-rail)}
#aidc .ps-plot{display:block;width:100%;height:276px;overflow:hidden;touch-action:pan-y;cursor:crosshair;user-select:none;-webkit-user-select:none;border-radius:8px;background:#091522}
#aidc .ps-plot svg{display:block;width:100%;height:100%;max-width:none}
#aidc .ps-plot text{font:11.5px system-ui,sans-serif;font-variant-numeric:tabular-nums;letter-spacing:0}
#aidc .ps-tools{display:flex;align-items:center;gap:12px;margin-top:10px}
#aidc .ps-tools input[type=range]{appearance:auto;flex:1;width:0;min-width:0;height:36px;accent-color:var(--ps-load);cursor:pointer;margin:0;padding:0;background:none;border:none}
#aidc .ps-tools button{display:flex;align-items:center;justify-content:center;gap:6px;height:36px;padding:0 10px;font-size:13px;font-weight:600;background:#0b1826;border:1px solid #345065;border-radius:7px;color:#dceaf5}
#aidc .ps-tools button:hover{background:#183346;border-color:#61dfea}
#aidc .ps-tools button:last-child{color:var(--ps-rail)}
#aidc .ps-tools svg{width:13px;height:13px;color:var(--ps-load)}
@container (max-width:445px){
 #aidc .ps-readings{grid-template-columns:repeat(2,minmax(0,1fr))}
 #aidc .ps-stat b{font-size:16px}
 #aidc .ps-tools{gap:8px}
 #aidc .ps-tools button{padding:0 8px;height:40px}
 #aidc .ps-tools button:first-child{width:40px}
 #aidc .ps-tools button:first-child span{display:none}
 #aidc .ps-plot{height:252px}
}`;
    document.head.appendChild(css);
  }

  // Axis spacing uses rounded multiples of powers of ten.
  function interval(raw) {
    const scale=10**Math.floor(Math.log10(raw));
    return scale*([1,2,2.5,5].find(m=>m*scale>=raw) || 10);
  }
  function ticks(low,high,n) {
    const step=interval((high-low)/n);
    const first=Math.ceil(low/step);
    const values=[];
    for (let i=0;i<=n && (first+i)*step<=high;i++) {
      const v=(first+i)*step;
      values.push([v,String(+v.toPrecision(10))]);
    }
    return values;
  }
  function scale(low,high,top,bottom,unit) {
    const span=Math.max(high-low,Math.abs(low)*1e-6,1e-12);
    const margin=high===low ? Math.max(.01,Math.abs(low)*.05) : span*.16;
    const lo=low-margin, hi=high+margin;
    const levels=ticks(lo,hi,4).map(([v,s])=>[v,s+' '+unit]);
    return {top,bottom,levels,y:v=>bottom-(v-lo)/(hi-lo)*(bottom-top)};
  }
  function reading(v,precision) {
    if (Math.abs(v)>=1e6 || (v!==0 && Math.abs(v)<10**-precision)) return v.toExponential(2);
    return v.toFixed(precision);
  }
  function dot(x,y,color,r) {
    return `<circle cx="${x}" cy="${y}" r="${r}" fill="${color}" stroke="#08141e" stroke-width="1.5"/>`;
  }

  window.PEPulseScope=function (element, solution, en) {
    styleScope();
    const {samples,startUs,endUs,baseA,peakA,minV,maxV,minTimeUs}=solution;
    const duration=endUs-startUs;
    const tr=(zh,eng)=>en?eng:zh;
    const labels=[tr('時間','Time'),tr('負載','Load'),tr('電源','Source'),tr('母線','Bus')];
    const jump=tr('最低電壓','Min V');
    const caption=tr('母線負載電流、電源電流和電壓波形，使用下方滑桿讀取數值。','Bus load current, source current and voltage. Use the slider for readings.');
    element.innerHTML=`<div class="ps-wrap">
      <div class="ps-readings">${labels.map((s,i)=>`<div class="ps-stat"><span>${i?'<i></i>':''}${s}</span><b></b></div>`).join('')}</div>
      <div class="ps-plot" role="img" aria-label="${caption}"></div>
      <div class="ps-tools">
        <button type="button"></button>
        <input type="range" min="0" max="1000" step="1" aria-label="${tr('波形游標時間','Waveform cursor time')}">
        <button type="button" aria-label="${tr('移至最低電壓','Jump to minimum voltage')}">${jump}</button>
      </div>
    </div>`;
    const plot=element.querySelector('.ps-plot');
    const readings=element.querySelectorAll('.ps-stat b');
    const [play,minimum]=element.querySelectorAll('.ps-tools button');
    const slider=element.querySelector('.ps-tools input');
    const load='#61dfea', source='#ada6ff', rail='#ffd268';
    const clamp=x=>Math.max(0,Math.min(1,x));
    let t=minTimeUs, left, width, x, amps, volts, cursor;
    let frame=null, disposed=false;

    function atFraction(fraction) {
      return fraction>=1 ? endUs : startUs+duration*clamp(fraction);
    }
    function probe(time) {
      t=time;
      const pt=solution.sample(t);
      const values=[reading(t,2)+' µs',reading(pt.loadA,2)+' A',reading(pt.sourceA,2)+' A',reading(pt.voltageV,4)+' V'];
      readings.forEach((el,i)=>{el.textContent=values[i]});
      slider.value=Math.round(1000*(time-startUs)/duration);
      slider.setAttribute('aria-valuetext',values.map((v,i)=>labels[i]+' '+v).join(', '));
      if (!cursor) return;
      cursor.setAttribute('transform',`translate(${x(t)} 0)`);
      cursor.innerHTML=`<path d="M0,${amps.top}V${volts.bottom}" stroke="#d6e6f5" stroke-dasharray="3 3" opacity=".88"/>
        ${dot(0,amps.y(pt.loadA),load,4.5)}${dot(0,amps.y(pt.sourceA),source,3.5)}${dot(0,volts.y(pt.voltageV),rail,4)}`;
    }

    function draw() {
      if (disposed || !plot.clientWidth) return;
      const w=plot.clientWidth, h=plot.clientHeight, mid=(h-24)/2;
      amps=scale(baseA,peakA,10,mid-8,'A');
      volts=scale(minV,maxV,mid+10,h-31,'V');
      const longest=Math.max(...[...amps.levels,...volts.levels].map(([,s])=>s.length));
      left=Math.min(w*.40,Math.max(44,longest*6.8+12));
      width=w-left-13;
      x=time=>left+width*(time-startUs)/duration;
      const xt=ticks(startUs,endUs,Math.max(3,Math.floor(width/56)));
      const grid=[amps,volts].map(({top,bottom,levels,y})=>`
        <rect x="${left}" y="${top}" width="${width}" height="${bottom-top}" fill="#0c1c2b" stroke="#22394c"/>
        ${xt.map(([v])=>`<path d="M${x(v)},${top}V${bottom}" stroke="${v===0?'#456079':'#233b4e'}"/>`).join('')}
        ${levels.map(([v,s])=>`<path d="M${left},${y(v)}h${width}" stroke="#233b4e"/>
          <text x="${left-7}" y="${y(v)+4}" text-anchor="end">${s}</text>`).join('')}`).join('');
      function trace(axis,key,color,dash='') {
        const points=samples.map(p=>x(p.tUs).toFixed(2)+','+axis.y(p[key]).toFixed(2)).join(' ');
        return `<polyline points="${points}" fill="none" stroke="${color}" stroke-width="2.2" stroke-linejoin="round" ${dash}/>`;
      }
      const mx=x(minTimeUs), my=volts.y(minV), flip=mx>left+width/2;
      const mark=solution.droopV>0 ? `
        <circle cx="${mx}" cy="${my}" r="6" stroke="${rail}" fill="#0c1c2b" stroke-width="1.5"/>
        <text x="${mx+(flip?-10:10)}" y="${my-10}" text-anchor="${flip?'end':'start'}" fill="${rail}" stroke="#0c1c2b" stroke-width="4" paint-order="stroke">MIN</text>` : '';
      plot.innerHTML=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" aria-hidden="true" fill="#a3b9cb">
        ${grid}
        ${xt.map(([v,s])=>x(v)+s.length*3.5<w-27 ? `<text x="${x(v)}" y="${h-10}" text-anchor="middle">${s}</text>` : '').join('')}
        <text x="${w-9}" y="${h-10}" text-anchor="end">µs</text>
        ${trace(amps,'loadA',load)}
        ${trace(amps,'sourceA',source,'stroke-dasharray="7 4"')}
        ${trace(volts,'voltageV',rail)}${mark}
        <g class="ps-cursor"></g>
      </svg>`;
      cursor=plot.querySelector('.ps-cursor');
      probe(t);
    }

    function setPlaying(on) {
      const title=on ? tr('暫停','Pause') : tr('播放','Play');
      play.setAttribute('aria-label',title);
      play.innerHTML=`<svg viewBox="0 0 14 14" aria-hidden="true" fill="currentColor"><path d="${on?'M2 1h4v12H2zM8 1h4v12H8z':'M2 1l11 6-11 6z'}"/></svg><span>${title}</span>`;
    }
    function pause() {
      if (frame===null) return;
      cancelAnimationFrame(frame);
      frame=null;
      setPlaying(false);
    }
    function toggle() {
      if (frame!==null) return pause();
      if (t===endUs) probe(startUs);
      const origin=t, start=performance.now();
      setPlaying(true);
      function advance(now) {
        if (disposed) return;
        probe(Math.min(endUs,origin+Math.max(0,now-start)*duration/6500));
        if (t===endUs) pause();
        else frame=requestAnimationFrame(advance);
      }
      frame=requestAnimationFrame(advance);
    }
    function seek(e) {
      if (!cursor || !e.isPrimary) return;
      if (e.type==='pointerdown') plot.setPointerCapture(e.pointerId);
      if (e.pointerType!=='mouse' && !plot.hasPointerCapture(e.pointerId)) return;
      pause();
      const box=plot.getBoundingClientRect();
      const pixel=(e.clientX-box.left)*plot.clientWidth/box.width;
      probe(atFraction((pixel-left)/width));
    }
    function scrub() {
      pause();
      probe(atFraction(Number(slider.value)/1000));
    }
    function showMin() {pause();probe(minTimeUs)}
    plot.addEventListener('pointerdown',seek);
    plot.addEventListener('pointermove',seek);
    slider.addEventListener('input',scrub);
    minimum.addEventListener('click',showMin);
    play.addEventListener('click',toggle);
    setPlaying(false);
    draw();
    const observer=new ResizeObserver(draw);
    observer.observe(plot);
    return function dispose() {
      disposed=true;
      observer.disconnect();
      pause();
      plot.removeEventListener('pointerdown',seek);
      plot.removeEventListener('pointermove',seek);
      slider.removeEventListener('input',scrub);
      minimum.removeEventListener('click',showMin);
      play.removeEventListener('click',toggle);
    };
  };
})();
