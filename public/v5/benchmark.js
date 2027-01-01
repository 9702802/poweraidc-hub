(() => {
'use strict';
const root = document.getElementById('pe-benchmark');
if (!root || window.V5Bench) return;
const en = document.documentElement.dataset.lang === 'en';
const t = (zh, english) => en ? english : zh;
// [Pout in W, measured efficiency in %]. One test condition per curve.
// Source documents and measurement boundaries are specified per record below.
const samples = {
  PMP41017: [[245.88,96.85],[489.4,97.92],[731.52,98.1],[972.32,98.09],[1448.76,97.72],[1918.56,97.24],[2376.8,96.58]],
  PMP22951: [[271.403,93.62],[542.689,92.42],[811.593,93.81],[1085.313,95.24],[1356.439,96.36],[1627.247,96.45],[1898.096,96.56],[2169.299,96.75],[2438.227,97.11],[2709.261,97.45],[3033.34,97.31]],
  PMP23591: [[24.251,83.895],[48.265,90.864],[72.272,92.681],[96.275,93.318],[120.3,94.111],[144.316,94.695],[168.34,95.093],[192.38,95.368],[216.421,95.565],[240.451,95.703],[264.488,95.794],[288.516,95.848],[312.525,95.877],[336.582,95.886],[360.611,95.875],[384.639,95.851],[408.73,95.812],[432.761,95.76],[456.807,95.704],[480.857,95.64],[504.899,95.574],[528.945,95.511],[552.974,95.447],[577.014,95.38],[601.076,95.312]],
  PMP20978: [[97.88,89.31],[195.48,94.21],[292.8,95.84],[389.76,96.56],[486.5,96.99],[582.84,97.18],[678.86,97.3],[726.75,97.32],[774.4,97.43],[822.12,97.41],[869.58,97.37],[916.94,97.38],[964.2,97.37]],
  PMP21277: [[15.36,94.46],[30.739,96.48],[46.09,97.09],[61.433,97.33],[76.796,97.41],[92.147,97.41],[107.515,97.38],[123.017,97.29],[138.297,97.2],[153.795,97.07]],
  PMP21278: [[1.35,27.212],[3.158,46.832],[6.171,63.116],[9.185,71.958],[12.199,76.977],[15.212,80.771],[18.225,83.342],[21.262,85.384],[24.276,86.896],[27.264,88.032],[30.279,89.043],[33.292,89.882],[36.306,90.596],[39.319,91.209],[42.332,91.645],[48.383,92.411],[54.41,92.899],[60.414,93.186],[72.468,93.626],[84.548,94.121],[96.578,94.493],[108.653,94.823],[120.704,95],[150.909,95.352],[181.177,95.525],[211.395,95.586],[242.956,95.563],[273.151,95.505],[302.81,95.419]],
  TND6454: [[250,94.31],[500,95.94],[750,95.81],[1000,95.38]],
};
const ti = (id,doc,bom,page) => ({
  id, vendor:'TI', url:'https://www.ti.com/tool/'+id,
  report:'https://www.ti.com/lit/pdf/'+doc+(page ? '#page='+page : ''),
  bom:'https://www.ti.com/lit/'+bom, doc
});
const st = id => ({id, vendor:'ST', url:'https://www.st.com/en/evaluation-tools/'+id.toLowerCase()+'.html'});
const designs = [
  {...ti('PMP41017','TIDT337','zip/TIDMBK1',4),
    tags:['llc'], top:'2φ HB LLC', tech:['GaN'], w:3000, vin:'340–420 VDC', out:'12 V',
    efficiency:'98.1%', density:'313', parts:'LMG3422 · F280039C',
    test:'§2.2 · 385 VDC', note:t('另接 12 V 偏壓，是否計入未確認。實測至 2376.8 W。','External 12 V bias, inclusion unclear. Tested to 2376.8 W.')},
  {...ti('PMP22951','TIDT331','zip/TIDMBS9',4),
    tags:['psfb'], top:'PSFB · 140 kHz', tech:['GaN'], w:3000, vin:'350–400 VDC', out:'54 V',
    efficiency:'97.45%', parts:'LMG3522R030 · TMS320F280049C',
    test:'Table 2-1 · 385 VDC', note:t('不含偏壓，輸出分流電阻及 ORing FET 短接，強制風冷。','Bias excluded. Output shunts and ORing FETs bypassed. Forced air.')},
  {...ti('PMP20978','TIDUDX9','zip/TIDRTZ6',20),
    tags:['llc'], top:'LLC · 950 kHz', tech:['GaN'], w:1000, vin:'380–400 VDC', out:'48 V',
    efficiency:'97.6%', density:'>140', parts:'UCD7138 · UCD3138A',
    test:'§2 · 390 VDC', note:t('曲線採含 5 V 偏壓欄，風冷。密度限功率級。','Curve includes 5 V bias. Fan cooling. Density for power stage only.')},
  {...ti('PMP23591','TIDT447','pdf/SLVRBQ1',4),
    tags:['buck','buck2'], top:'2φ Buck · 440 kHz', tech:['GaN'], w:600, vin:'20–60 VDC', out:'12 V',
    efficiency:'95.886%', metric:t('表內最高','Table max'), parts:'LM5137F-Q1 · LMG2100R026',
    test:'Table 2-2 · 48 VDC', note:t('取全部 25 個帶載點。超過 25 A 需風冷。','All 25 loaded measurements. Fan required above 25 A.')},
  {id:'TND6454', vendor:'onsemi', url:'https://www.onsemi.com/download/reference-designs/pdf/tnd6454-d.pdf',
    report:'https://www.onsemi.com/download/reference-designs/pdf/tnd6454-d.pdf#page=33',doc:'TND6454/D',
    bom:'https://www.onsemi.com/download/reference-designs/pdf/tnd6454-d.pdf#page=56',
    tags:['pfc','llc'], top:'TP PFC + LLC', tech:['GaN','Si'], w:1000, vin:'90–265 VAC', out:'48 V',
    efficiency:'95.94%', metric:t('表內最高','Table max'), parts:'NCP1681 · NCP13994 · NCP58921 · NTMT064N65S3H',
    test:'Table 2 · 230 VAC', note:t('功率級不含待機卡，強制風冷。元件見表 3。','Power stage excludes auxiliary standby card. Forced air. Parts in Table 3.')},
  {id:'REF-3K3W-3LFC-PSU', vendor:'Infineon', url:'https://www.infineon.com/evaluation-board/REF-3K3W-3LFC-PSU',
    tags:['pfc','llc','flying'], top:'3LFC PFC + HB LLC', tech:['SiC','GaN','Si'], w:3300, vin:'180–265 VAC', out:'48–51 V',
    efficiency:'97.6%', density:'98', parts:'IMT40R025M2H · IGT65R035D2 · IPT60R016CM8',
    note:t('LLC 500 kHz。產品頁未指定峰值負載。完整文件可能需登入。','500 kHz LLC. Peak load unspecified. Full documents may require login.')},
  {...st('STDES-3KWTLCP'), tags:['pfc','llc'], top:'TP PFC + FB LLC', tech:['SiC','Si'], w:3000,
    vin:'90–264 VAC', out:'53.5 V', efficiency:'96.3%', density:'40', parts:'STM32G474RBT6 ×2 · SCTW35N65G2V ×2 · STY139N65M5 ×2 · STW70N65DM6-4 ×4 · STL130N8F7 ×16',
    bom:'https://www.st.com/resource/en/bill_of_materials/stdes-3kwtlcp_bom.pdf',
    note:t('230 VAC 可達 3 kW，115 VAC 限 1.5 kW。BOM 見原廠文件區。','3 kW at 230 VAC, limited to 1.5 kW at 115 VAC. BOM under documents.')},
  {id:'CRPS 4.5 kW', analyticsId:'navitas-crps-4500w', vendor:'Navitas', url:'https://ir.navitassemi.com/news-releases/news-release-details/nvidia-selects-navitas-collaborate-next-generation-800-v-hvdc',
    report:'https://assets.navitassemi.com/art_91_80-PLUS-Ruby-%C3%A2%C2%80%C2%93-The-New-Efficiency-Target-for-Data-Centers-1.pdf#page=4',doc:'Fig. 2',
    tags:['pfc','llc'], top:'TP PFC + LLC', tech:['GaN','SiC'], w:4500, ac:true, out:'54 V',
    efficiency:'>97%', metric:t('原廠公告','Vendor claim'), density:'137', parts:'GaNSafe · Gen3-Fast SiC',
    note:t('依原廠 2025 年文章 Figure 2。使用方案名稱與元件系列，未列板號。','2025 vendor article, Fig. 2. Descriptive name and device families, no board ID.')},
  {...ti('TIDA-010054','TIDUES0','pdf/TIDRZW1'),
    tags:['dab'], top:'DAB · 100 kHz', tech:['SiC'], w:10000, vin:'700–800 VDC', out:'500 V',
    efficiency:'98.7%', parts:'UCC21710 · TMS320F280039',
    note:t('採原廠產品頁 .1 正向規格，滿載效率 98%。','Product page option .1, forward direction. Full load 98%.')},
  {...ti('PMP21277','TIDUE09','pdf/TIDRUJ1',8),
    tags:['boost'], top:'Sync Boost', tech:['Si'], w:153.75, vin:'10.8–13.2 VDC', out:'20.5 V',
    efficiency:'97.6%', parts:'LM5122 · CSD18540Q5B ×2', test:'§5.2 · 12 VDC',
    note:t('額定 7.5 A。曲線固定 12 V 輸入，原廠峰值涵蓋其他輸入。','7.5 A nominal. Curve at 12 V only. Peak spans other inputs.')},
  {...ti('PMP21278','TIDUE39','pdf/TIDRVC2',7),
    tags:['four'], top:'4-switch Buck-Boost', tech:['Si'], w:300, vin:'9–50 VDC', out:'12 V',
    efficiency:'97%', parts:'LM5176 · CSD19502Q5B ×4 · CSD17573Q5B ×4',
    test:'§4 · 24 VDC', note:t('230 kHz，曲線為降壓模式，原廠峰值涵蓋其他輸入。','230 kHz, buck mode curve. Peak spans other inputs.')},
  {...ti('PMP10799','TIDUBO6','pdf/TIDRL97'),
    tags:['buck'], top:'Sync Buck', tech:['Si'], w:96, vin:'19–32 VDC', out:'12 V',
    efficiency:'>97%', metric:t('指定負載','Load range'), parts:'TPS40170 · CSD18504Q5A ×2',
    note:t('限 24 V 輸入、4.5–8 A 輸出。','At 24 V input, 4.5–8 A output.')},
  {id:'ISL6740EVAL3Z', vendor:'Renesas', url:'https://www.renesas.com/en/document/mat/isl6740eval3z-user-guide',
    bom:'https://www.renesas.com/en/document/mat/isl6740eval3z-user-guide#page=5',
    tags:['halfbridge','buck'], top:'HB + Sync Buck', tech:['Si'], w:59.7, vin:'36–72 VDC', out:'±12 / 3.3 / 1.5 V',
    efficiency:'86.8–90.3%', metric:t('滿載','Full load'), parts:'ISL6740 · ISL6402 · FDS3672-T',
    note:t('功率由各路額定 V×I 合計。滿載 72 V 為 86.8%，36 V 為 90.3%。','Sum of rated rail V×I. Full load 86.8% at 72 V, 90.3% at 36 V.')},
  {...st('EVLACF01UC65'), tags:['flyback'], top:'Active Clamp Flyback', tech:['GaN'], w:65, vin:'90–264 VAC', out:'5 / 9 / 15 / 20 V',
    efficiency:'93%', metric:t('滿載','Full load'), density:'23', parts:'STACF01A · MasterGaN1L · SRK1004D',
    note:t('90 VAC 滿載效率。USB PD 可選輸出。','Full load at 90 VAC. Selectable USB PD outputs.')},
  {...st('EVLVIPGAN65WP'), tags:['flyback'], top:'QR Flyback', tech:['GaN'], w:65, vin:'90–264 VAC', out:'5–20 V',
    efficiency:'>93%', parts:'VIPERGAN65W · SRK1001',
    note:t('五組固定 PDO，20 V / 3.25 A 時 65 W。','Five fixed PDOs. 65 W at 20 V / 3.25 A.')},
  {...ti('PMP40586','TIDT334','zip/TIDMBV9'),
    tags:['llc'], top:'HHC LLC', tech:[], w:1008, vin:'340–420 VDC', out:'12 V', parts:'UCD3138',
    note:t('產品表列 1008 W。報告重點為控制迴路與暫態。','Product table lists 1008 W. Report covers control loop and transients.')}
];

const panel = document.createElement('div');
panel.id = 'v5-benchmark';
panel.dataset.noI18n = '';
const old = document.createElement('details');
old.className = 'b5-archive';
const oldHeader = document.createElement('summary');
oldHeader.dataset.noI18n = '';
oldHeader.textContent = t('多案查表與 CSV · 原始 7 案','Multi-design table and CSV · Original 7 designs');
old.append(oldHeader, ...root.querySelectorAll(':scope > .pe-panel'));
old.addEventListener('toggle', () => {
  if (old.open) window.dispatchEvent(new Event('resize'));
});
const heading = root.querySelector('.pe-heading h2');
if (heading) {
  heading.dataset.noI18n = '';
  heading.textContent=t('原廠設計比較','Compare reference designs');
}
const stamp = root.querySelector('.pe-heading .pe-flag');
if (stamp) {
  stamp.dataset.noI18n = '';
  stamp.textContent = t('原廠公開資料','Public vendor data')+' · 2026-12-24';
}
root.append(panel,old);

const topologies = {buck:'Buck',boost:'Boost',four:'4-switch Buck-Boost',llc:'LLC',dab:'DAB',pfc:'PFC',
  psfb:'PSFB',flyback:'Flyback',buck2:'2φ Buck',halfbridge:'Half Bridge',flying:'Flying Capacitor',
  boost2:'2φ Boost',clllc:'CLLLC',forward:'Forward',pushpull:'Push-Pull',fullbridge:'Full Bridge',
  inverting:'Inverting Buck-Boost',sepic:'SEPIC',cuk:'Ćuk',zeta:'Zeta',npc:'NPC'};
const named = list => Object.fromEntries(list.map(v=>[v,v]));
const fields = {
  topology:[t('架構','Topology'),topologies],
  vendor:[t('原廠','Vendor'),named([...new Set(designs.map(d=>d.vendor))])],
  tech:[t('功率元件','Technology'),named(['Si','GaN','SiC'])],
  power:[t('輸出功率','Rated power'),{low:'< 1 kW',mid:'1 – < 3 kW',high:'≥ 3 kW'}]
};
const band = w => w<1000 ? 'low' : w<3000 ? 'mid' : 'high';
const boundary = d => d.ac || d.vin?.endsWith('VAC') ? 'AC-DC' : 'DC-DC';
const metric = d => d.efficiency ? (d.metric || t('原廠峰值','Vendor peak')) : '';
const points = d => samples[d.id] || [];
const count = d => points(d).length;
const selected = () => [state.a,state.b].map(id=>designs.find(d=>d.id===id)).filter(Boolean);
const filterRows = s => designs.filter(d =>
  (!s.topology || d.tags.includes(s.topology)) && (!s.vendor || d.vendor===s.vendor) &&
  (!s.tech || d.tech.includes(s.tech)) && (!s.power || band(d.w)===s.power) && (!s.measured || count(d)));
const opt = (id,txt,active,unavailable=false) =>
  `<option value="${id}"${active?' selected':''}${unavailable?' disabled':''}>${txt}</option>`;
const label = (s,d) => (s ? s+' · ' : '') + d.vendor+' '+d.id;
const link = (url,txt) => url ? `<a href="${url}" target="_blank" rel="noopener noreferrer">${txt} ↗</a>` : '';
const missing = t('未核對','Unverified');
const channel = i => i ? 'B' : 'A';
let state;
panel.innerHTML = `
  <div class="b5-filter">${Object.entries(fields).map(([key,[title,items]]) =>
    `<label>${title}<select data-filter="${key}">${opt('',t('全部','All'))}
    ${Object.entries(items).map(([id,name])=>opt(id,name,false,key==='topology'&&!designs.some(d=>d.tags.includes(id)))).join('')}</select></label>`).join('')}
  </div>
  <div class="b5-bar">
    <label><input type="checkbox" data-filter="measured">${t('只看實測曲線','With curves')}</label>
    <span role="status" class="b5-count"></span>
    <button type="button" data-act="reset">${t('清除篩選','Clear filters')}</button>
  </div>
  <div class="b5-result"></div>`;
const result = panel.querySelector('.b5-result');

function set(s={}) {
  if (s===null || typeof s!=='object' || Array.isArray(s)) return false;
  const next={measured:s.measured===true};
  for (const [key,[,items]] of Object.entries(fields)) {
    next[key]=typeof s[key]==='string' && Object.hasOwn(items,s[key]) ? s[key] : '';
  }
  const rows=filterRows(next);
  next.a=rows.find(d=>d.id===s.a)?.id || rows[0]?.id || '';
  next.b=rows.find(d=>d.id===s.b && d.id!==next.a)?.id || rows.find(d=>d.id!==next.a)?.id || '';
  state=next;
  for (const el of panel.querySelectorAll('[data-filter]')) {
    if (el.type==='checkbox') el.checked=state.measured;
    else el.value=state[el.dataset.filter];
  }
  panel.querySelector('.b5-count').textContent=`${rows.length} / ${designs.length} ${t('案','designs')}`;
  render(rows);
  return rows.length>0;
}
function render(rows) {
  if (!rows.length) {
    result.innerHTML=`<p class="b5-empty">${topologies[state.topology]||''} ${t('此條件下暫無公開方案。可清除篩選查看其他資料。','No matching public designs. Clear filters to see the full collection.')}</p>`;
    return;
  }
  const pair=selected();
  const cards=pair.map((d,i)=>`
    <div class="b5-slot" data-ch="${i}">
      <label><b>${channel(i)}</b><span class="b5-choice" aria-hidden="true">${label('',d)}</span><select data-slot="${i?'b':'a'}" aria-label="${t('設計','Design')} ${channel(i)}">${rows.map(row=>opt(row.id,label('',row)+' · '+row.w+' W',d===row)).join('')}</select></label>
      <div class="b5-tag">${d.top} · ${boundary(d)}</div>
      <div class="b5-number">${d.efficiency||'—'} <small>${metric(d)||missing}</small></div>
      <span>${d.w} W · ${d.out}</span>
    </div>`).join('');
  const warning = pair.length===2 && boundary(pair[0])!==boundary(pair[1]) ? t('跨 AC-DC 與 DC-DC，轉換範圍不同。','AC-DC and DC-DC have different boundaries.') :
    pair.length===2 && pair[0].out!==pair[1].out ? t('兩案輸出電壓不同。','Output voltages differ.') : '';
  const row = (title,value) => `<div class="b5-line"><dt>${title}</dt>${pair.map(d=>`<dd>${value(d)||missing}</dd>`).join('')}</div>`;
  const hasCurve=pair.some(count);
  result.innerHTML=`
    <div class="b5-pair">${cards}${pair.length<2?`<button class="b5-add" data-act="reset" type="button">${t('只有一案符合，清除條件加入 B','One match. Clear filters to add B')} ＋</button>`:''}</div>
    <div class="b5-chart">
      <div class="b5-head"><strong>${t('實測效率','Measured efficiency')} · η (%)</strong>
        <button type="button" data-act="csv">${t('匯出比較','Export')} CSV ↓</button>
      </div>
      ${hasCurve ? `<div class="b5-plot"></div><div class="b5-pair b5-readers">${pair.map((d,i)=>{
        const n=count(d);
        if(!n) return `<div data-ch="${i}">${channel(i)} · ${t('未收錄曲線','No curve')}</div>`;
        const start=points(d).findIndex(p=>p[1]===Math.max(...points(d).map(v=>v[1])));
        return `<div data-ch="${i}"><output id="b5-read-${i}"></output>
          <input type="range" min="0" max="${n-1}" step="1" value="${start}" data-point="${i}" aria-label="${label(channel(i),d)} ${t('實測點','measurement')}">
          <small>${d.test} · ${n} ${t('點','pts')}</small></div>`;
      }).join('')}</div>` : `<p class="b5-empty">${t('未收錄所選方案的表列量測點，無法繪製曲線。','No tabulated measurements in this selection.')}</p>`}
      <p>${warning} ${t('連線僅供讀圖，未外插。請分辨峰值、滿載及偏壓條件。','Lines connect measured points only. Check peak, full load and bias conditions.')}</p>
    </div>
    <dl class="b5-data" data-n="${pair.length}">
      ${row(t('原廠 / 方案','Design'),d=>link(d.url,label('',d)))}
      ${row(t('輸入 → 輸出','Input → output'),d=>(d.vin||missing)+' → '+d.out)}
      ${row(t('功率元件','Technology'),d=>d.tech.join(' / '))}
      ${row(t('功率密度','Density'),d=>d.density && d.density+' W/in³')}
      ${row(t('關鍵元件','Key parts'),d=>d.parts)}
      ${row(t('測試條件','Conditions'),d=>d.note)}
      ${row(t('原廠文件','Documents'),d=>[link(d.report,d.doc),link(d.bom,'BOM '+(d.bom?.includes('/zip/')?'ZIP':'PDF'))].filter(Boolean).join(' ') || t('參見上方原廠連結','See design link above'))}
    </dl>
    <p class="b5-foot">${t('功率採方案標示的額定值。密度使用原廠數字，體積定義各異。元件僅列已核對的部分料號或系列。','Power uses design ratings. Vendor density boundaries vary. Selected parts and families only.')}</p>`;
  plot();
}

function plot() {
  const chart=result.querySelector('.b5-plot');
  if (!chart) return;
  const series=selected().map(points);
  const width=Math.max(chart.clientWidth,240);
  const height=width<500 ? 196 : 232;
  const all=series.flat(), values=all.map(p=>p[1]);
  const xMax=Math.max(...all.map(p=>p[0]));
  const dx=Math.pow(10, Math.floor(Math.log10(xMax))-1);
  const limit=Math.ceil(xMax/(dx*4))*dx*4;
  const bottom=Math.floor(Math.min(...values)-.25);
  const top=Math.min(100,Math.ceil(Math.max(...values)+.25));
  const x=w=>46+(width-67)*w/limit;
  const y=v=>14+(height-49)*(top-v)/(top-bottom);
  let paths='';
  for (let i=0;i<=4;i++) {
    const eff=bottom+i*(top-bottom)/4, p=i*limit/4;
    paths+=`<path stroke="#243243" fill="none" d="M46 ${y(eff)} H${width-21} M${x(p)} 14 V${height-35}"/>
      <text x="39" y="${y(eff)+4}" text-anchor="end">${+eff.toFixed(2)}</text>
      <text x="${x(p)}" y="${height-18}" text-anchor="middle">${p}</text>`;
  }
  for(const [i,pts] of series.entries()) {
    if (!pts.length) continue;
    const colour=i ? '#50e3ce' : '#ffda53';
    paths+=`<polyline points="${pts.map(([p,v])=>[x(p),y(v)].join(',')).join(' ')}" fill="none" stroke="${colour}" stroke-width="2" ${i?'stroke-dasharray="6 3"':''}/>`;
    paths+=pts.map(([p,v],index)=>`<circle id="b5-pt-${i}-${index}" cx="${x(p)}" cy="${y(v)}" r="2.6" fill="${colour}"><title>${channel(i)} · ${p} W · ${v}%</title></circle>`).join('');
  }
  chart.innerHTML=`<svg viewBox="0 0 ${width} ${height}" role="img" aria-label="${t('效率對輸出功率曲線','Efficiency vs. output power')}" fill="#a6b5c8">${paths}
    <text x="${width-4}" y="${height-2}" text-anchor="end">Pout (W)</text></svg>`;
  for (const slider of result.querySelectorAll('[data-point]')) readPoint(slider);
}
function readPoint(slider) {
  const i=Number(slider.dataset.point), index=Number(slider.value);
  const [power,eta]=points(selected()[i])[index];
  const value=power+' W · '+eta+'%';
  const read=result.querySelector('#b5-read-'+i);
  const percent=document.createElement('span');
  percent.textContent=eta+'%';
  read.replaceChildren(channel(i)+' · '+power+' W ',percent);
  slider.setAttribute('aria-valuetext',value);
  result.querySelector('.b5-active-'+i)?.classList.remove('b5-active-'+i);
  result.querySelector(`#b5-pt-${i}-${index}`)?.classList.add('b5-active-'+i);
}
function download() {
  const csv=[['Channel','Vendor','Design','Topology','Boundary','Technology','Rated W','Vin','Vout','Efficiency','Metric','Density W/in3','Parts','Notes','Vendor link','Document','BOM','Test','Measured W','Measured %']];
  selected().forEach((d,i)=>{
    const vals=[channel(i),d.vendor,d.id,d.top,boundary(d),d.tech.join('/'),d.w,d.vin,d.out,d.efficiency,metric(d),d.density,d.parts,d.note,d.url,d.report,d.bom,d.test];
    for(const p of count(d)?points(d):[['','']]) csv.push([...vals,...p]);
  });
  const text=csv.map(row=>row.map(v=>'"'+String(v??'').replace(/"/g,'""')+'"').join(',')).join('\r\n');
  const url=URL.createObjectURL(new Blob(['\ufeff',text],{type:'text/csv;charset=utf-8'}));
  const a=document.createElement('a');
  a.href=url;
  a.download='PELAB-V5-benchmark.csv';
  panel.append(a);
  a.click();
  a.remove();
  setTimeout(()=>URL.revokeObjectURL(url),30000);
}
function summary() {
  const rows=selected();
  if(!rows.length) return [[t('架構','Topology'),topologies[state.topology]||'—'],[t('符合方案','Matches'),'0']];
  return rows.flatMap((d,i)=>[
    [channel(i),label('',d)+' · '+d.top+' · '+boundary(d)],
    [t('工作條件','Operating point'),(d.vin||missing)+' → '+d.out+' · '+d.w+' W'],
    [t('效率 / 密度','Efficiency / density'),(d.efficiency?d.efficiency+' '+metric(d):missing)+' / '+(d.density?d.density+' W/in³':missing)],
    [t('曲線 / 條件','Curve / conditions'),(d.test?d.test+' · '+count(d)+' pts · ':'')+d.note],
    [t('關鍵元件','Key parts'),d.parts],
    [t('原廠資料','Reference'),d.report||d.url]
  ]);
}
panel.addEventListener('input',e=>{
  if(e.target.hasAttribute('data-point')) readPoint(e.target);
});
panel.addEventListener('change',e=>{
  const el=e.target;
  const key=el.dataset.filter;
  if(key) {
    set({...state,[key]:el.type==='checkbox'?el.checked:el.value});
    return;
  }
  const slot=el.dataset.slot;
  if (slot!=='a' && slot!=='b') return;
  const before=state, choice=el.value;
  const other=slot==='a'?'b':'a';
  set({...before,[slot]:choice,[other]:before[other]===choice?before[slot]:before[other]});
  result.querySelector('[data-slot="'+slot+'"]')?.focus({preventScroll:true});
  // A comparison needs a new design, not a swap of the same two boards.
  if (!e.isTrusted || choice===before.a || choice===before.b || state[slot]!==choice) return;
  const [a,b]=selected();
  if (a && b && a.id!==b.id) window.PE5?.track('compare_select',{
    tool_id:'pe-benchmark', design_a:a.analyticsId||a.id, design_b:b.analyticsId||b.id
  });
});
panel.addEventListener('click',e=>{
  const action=e.target.dataset.act;
  if(action==='reset') set({a:state.a,b:state.b});
  if(action==='csv') download();
});
if (typeof ResizeObserver==='function') {
  let width;
  new ResizeObserver(entries=>{
    const next=entries[0].contentRect.width;
    if(next>0 && next!==width) plot();
    width=next;
  }).observe(panel);
} else window.addEventListener('resize',plot);
set();
window.V5Bench={
  get:()=>({...state}), set, summary,
  filter:topology=>set({topology:topology==='bb'?'inverting':topology})
};
})();
