(function () {
  'use strict';
  const anchor = document.getElementById('semi-compare');
  if (!anchor || document.getElementById('semi-part-library')) return;
  const parts = [
    {id:'LMG3522R030-Q1', type:'TI · GaN，整合驅動', pdf:'https://www.ti.com/lit/ds/symlink/lmg3522r030-q1.pdf#page=5', ref:'Rev. D §5.5', cold:'26 / 35', hot:'45', temp:'Tj = 125 °C', test:'Tj = 25 °C，VIN = 5 V', hotTest:'VIN = 5 V', coss:'235 pF（典型）；VDS = 400 V', cossV:400},
    {id:'LMG3522R050', type:'TI · GaN，整合驅動', pdf:'https://www.ti.com/lit/ds/symlink/lmg3522r050.pdf#page=7', ref:'Rev. A 電氣特性', cold:'43 / 55', hot:'73', temp:'Tj = 125 °C', test:'Tj = 25 °C，VIN = 5 V', hotTest:'VIN = 5 V', coss:'148 pF（典型）；VDS = 400 V', cossV:400},
    {id:'C3M0060065K', type:'Wolfspeed · SiC，外接驅動', pdf:'https://assets.wolfspeed.com/uploads/2024/01/Wolfspeed_C3M0060065K_data_sheet.pdf#page=2', ref:'Rev. 5，p.2', cold:'60 / 79', hot:'80', temp:'Tj = 175 °C', test:'Tc = 25 °C，VGS = 15 V，ID = 13.2 A', hotTest:'VGS = 15 V，ID = 13.2 A', coss:'80 pF（典型）；VDS = 600 V、VGS = 0 V、1 MHz、25 mV AC', cossV:600}
  ];
  anchor.parentElement.insertAdjacentHTML('afterend', '<section class="pe-panel" id="semi-part-library" aria-labelledby="semi-part-title"><h3 id="semi-part-title">原廠元件料庫 · 650 V 類別</h3><p class="pe-note">選兩個型號並排。保留原廠工況與典型／最大值，不自動填入上方模型，不據此推薦料號。</p><div class="eng-controls"><label>元件 A <select id="semi-part-a"></select></label><label>元件 B <select id="semi-part-b"></select></label></div><div id="semi-part-table" class="pe-table-wrap" aria-live="polite"></div></section>');
  const a = document.getElementById('semi-part-a'), b = document.getElementById('semi-part-b');
  const out = document.getElementById('semi-part-table');
  for (const el of [a,b]) el.innerHTML = parts.map((d,i) => `<option value="${i}">${d.id}</option>`).join('');
  b.value = '1';
  function render() {
    const picks = [parts[a.value], parts[b.value]];
    if (picks.some(p => !p)) return;
    const row = (label, func) => `<tr><th scope="row">${label}</th>${picks.map(p => `<td>${func(p)}</td>`).join('')}</tr>`;
    const status = picks[0] === picks[1] ? '已選同一型號。'
      : picks[0].temp !== picks[1].temp || picks[0].cossV !== picks[1].cossV
      ? '高溫與 Coss 測試工況不同，不能直接排名。'
      : '只在表列工況下比較；缺少最大值不能以典型值代替。';
    out.innerHTML = `<table><caption>原廠靜態規格；650 V 等級不代表相同降額</caption><thead><tr><th scope="col">特性</th>${picks.map(p => `<th scope="col">${p.id}</th>`).join('')}</tr></thead><tbody>` +
      row('技術與來源', p => `${p.type}<br><a href="${p.pdf}" target="_blank" rel="noopener">${p.ref}</a>`) +
      row('室溫 RDS(on)', p => `${p.cold} mΩ（典型／最大）<br>${p.test}`) +
      row('高溫 RDS(on)', p => `${p.hot} mΩ（典型）<br>${p.temp}，${p.hotTest}<br>最大值未列`) +
      row('Coss 單點', p => p.coss) + `</tbody></table><p class="pe-note">${status} Coss 單點不能代替 Eoss、Qoss 或完整曲線。</p>`;
  }
  a.addEventListener('change', render); b.addEventListener('change', render); render();
})();
