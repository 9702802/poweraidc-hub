(function (A) {
  'use strict';
  const {
    t,
    config,
    fields,
    fieldText,
    caption,
    number: n,
    count,
    mode,
    gridName,
    hasP,
    hasL,
    fmt,
    label,
  } = A;
  const $ = (s) => document.querySelector(s);
  const file = location.protocol === 'file:';
  let lang = 'zh';
  try {
    const requested = new URLSearchParams(location.search).get('lang');
    const stored = localStorage.getItem('pelab-lang');
    const use = requested || stored || (!file && !navigator.language.startsWith('zh') ? 'en' : 'zh');
    if (use === 'en') lang = 'en';
  } catch {}
  A.setLang(lang);
  const symbols = {
    down: 'M5 8L12 15L19 8',
    arrow: 'M4 12H20M13 5L20 12L13 19',
    run: 'M6 4L19 12L6 20Z',
    reset: 'M3 10A9 9 0 1 1 5 18M3 4V10H9',
    open: 'M3 19V8H20V19ZM4 8V5H10L12 8M8 13H15',
    out: 'M12 3V15M7 10L12 15L17 10M4 15V20H20V15',
    link: 'M10 13A4 4 0 0 0 16 13L20 9A4 4 0 0 0 14 3L12 5M14 11A4 4 0 0 0 8 11L4 15A4 4 0 0 0 10 21L12 19',
    tune: 'M3 6H9M13 6H21M3 12H14M18 12H21M3 18H6M10 18H21M9 4H13V8H9ZM14 10H18V14H14ZM6 16H10V20H6Z',
    sweep: 'M3 12H7L10 4L14 20L17 12H21',
    check: 'M4 11L9 16L20 5',
    close: 'M5 5L19 19M19 5L5 19',
    issue: 'M12 3L22 21H2ZM12 9V14M12 17V17.1',
    list: 'M4 5H20M4 12H20M4 19H20',
    two: 'M3 5H10V19H3ZM14 5H21V19H14ZM10 12H14',
    cross: 'M3 12H21M12 3V21M5 12A7 7 0 1 0 19 12A7 7 0 1 0 5 12',
  };
  const ic = (k) =>
    '<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="' +
    symbols[k] +
    '"/></svg>';
  const btn = (act, str, cls = '', extra = '') =>
    '<button type="button" class="' + cls + '" data-action="' + act + '" ' + extra + '>' + str + '</button>';
  const opt = (id, text, v) =>
    '<option value="' + id + '"' + (id === v ? ' selected' : '') + '>' + text + '</option>';
  const main = $('#workbench');
  const dialog = $('#dialog');
  let s = A.defaults(),
    r,
    sel,
    plotKey,
    chart,
    dirty = false,
    showParams = false,
    toastTimer;
  let bootError = false,
    fromPacket = false;
  const drafts = new Map();
  function toast(str) {
    const bar = $('#toast');
    bar.hidden = false;
    bar.textContent = str;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => (bar.hidden = true), 3800);
  }
  function setLang() {
    document.documentElement.lang = lang === 'en' ? 'en' : 'zh-Hant';
    document.documentElement.dataset.lang = lang;
    document.title = 'PE.LAB · WCA | ' + t('最差工況分析', 'Worst-case analysis');
  }
  function header() {
    const brand =
      '<svg width="26" height="26" viewBox="0 0 28 28" aria-hidden="true"><path fill="#ffda53" d="M15 1H5L1 17h9L8 28l19-18H14l6-9z"/></svg>PE<span>.</span>LAB';
    return (
      '<header><div class="wrap top"><div class="identity">' +
      (file
        ? '<b class="logo">' + brand + '</b>'
        : '<a class="logo" href="/" aria-label="' +
          t('回 PE.LAB 首頁', 'PE.LAB home') +
          '">' +
          brand +
          '</a>') +
      '<span class="seam"></span><span class="lab">WCA <em>1.0</em></span></div><div class="tools">' +
      btn('lang', lang === 'en' ? '繁中' : 'EN', 'lang') +
      btn(
        'import',
        ic('open') + '<span>' + t('載入', 'Load') + '</span>',
        '',
        'aria-label="' + t('載入規格', 'Load case') + '"'
      ) +
      (file
        ? ''
        : btn(
            'share',
            ic('link') + '<span>' + t('分享', 'Share') + '</span>',
            'needs-valid',
            'aria-label="' + t('分享參數', 'Share parameters') + '"'
          )) +
      btn('export', ic('out') + t('匯出', 'Export'), 'needs-result') +
      '</div></div></header>'
    );
  }
  const order = ['chain', 'pfc', 'llc', 'buck', 'boost', 'inv', 'flyback'];
  function nav() {
    return (
      '<nav class="routes" aria-label="' +
      t('拓撲', 'Topology') +
      '">' +
      order
        .map((k) =>
          btn(
            'tab:' + k,
            (k === 'chain' ? ic('two') : '') + config[k].name,
            'route',
            'aria-pressed="' + (s.kind === k) + '"'
          )
        )
        .join('') +
      '</nav>'
    );
  }
  function settings() {
    const k = s.kind;
    let elements = '';
    if (hasP(k))
      elements +=
        '<label>PFC<select name="pfcType">' +
        opt('bridge', 'Bridge Boost', s.pfcType) +
        opt('tt', 'Totem-Pole', s.pfcType) +
        '</select></label>';
    if (hasL(k))
      elements +=
        '<label>LLC<select name="bridge">' +
        opt('fb', t('全橋', 'Full bridge'), s.bridge) +
        opt('hb', t('半橋', 'Half bridge'), s.bridge) +
        '</select></label>';
    let group = '';
    const range = Object.entries(s.ranges)
      .map(([key, arr]) => {
        const f = fields[key],
          name = fieldText(key, k);
        const txt = key === 'l' && k === 'flyback' ? 'Lm' : key === 'vo' && k === 'inv' ? '|Vo|' : f.abbr;
        const head = k === 'chain' ? { ac: '01 / PFC', vo: '02 / LLC' }[key] || '' : '';
        if (head) group = head;
        return (
          (head ? '<div class="subline">' + group + '</div>' : '') +
          '<div class="row" data-key="' +
          key +
          '">' +
          '<button type="button" data-action="tolerance:' +
          key +
          '" title="' +
          name +
          ' · ' +
          t('設定公差', 'Set tolerance') +
          '" aria-label="' +
          txt +
          ' ' +
          f.unit +
          ' · ' +
          name +
          ' · ' +
          t('設定公差', 'Set tolerance') +
          '">' +
          txt +
          ' <small>' +
          f.unit +
          '</small></button>' +
          arr
            .map(
              (v, i) =>
                '<input type="number" step="any" inputmode="decimal" name="' +
                key +
                ':' +
                i +
                '" value="' +
                (v ?? '') +
                '" min="' +
                f.lo +
                '" max="' +
                f.hi +
                '" aria-label="' +
                name +
                ' ' +
                ['MIN', 'NOM', 'MAX'][i] +
                ' ' +
                f.unit +
                '">'
            )
            .join('') +
          '</div>'
        );
      })
      .join('');
    const fixed = Object.entries(s.fixed)
      .map(([key, v]) => {
        const f = fields[key];
        return (
          '<label class="fixed" data-key="' +
          key +
          '"><span>' +
          fieldText(key, k) +
          ' <small>' +
          f.abbr +
          '</small></span><input type="number" min="' +
          f.lo +
          '" max="' +
          f.hi +
          '" inputmode="decimal" step="' +
          (f.integer ? '1' : 'any') +
          '" name="' +
          key +
          '" value="' +
          (v ?? '') +
          '"><small>' +
          f.unit +
          '</small></label>'
        );
      })
      .join('');
    const options = ['fast', 'std', 'fine'].map((x) => opt(x, gridName(x), s.grid)).join('');
    return (
      '<form id="inputs" novalidate><div class="bar"><h2>' +
      ic('tune') +
      t('輸入規格', 'Specifications') +
      '</h2>' +
      btn('reset', ic('reset') + t('範例', 'Presets'), 'plain') +
      '</div>' +
      '<div class="formbody">' +
      (elements ? '<div class="types">' + elements + '</div>' : '') +
      '<div class="row head"><span>' +
      t('參數 ±', 'Range ±') +
      '</span><span>MIN</span><span>NOM</span><span>MAX</span></div>' +
      range +
      '<div class="hint">' +
      t('點參數名稱可設定 ±% 或固定數值。', 'Tap a parameter to set ±% or fix its value.') +
      '</div>' +
      '<details class="limits"><summary>' +
      t('固定條件與限制', 'Constants & limits') +
      ' <small>' +
      Object.keys(s.fixed).length +
      '</small></summary><div>' +
      fixed +
      '</div></details>' +
      '<p class="hint">' +
      t('限制為可編輯示例，請換成設計規格。', 'Replace example limits with your design criteria.') +
      '</p></div>' +
      '<div class="runbox"><div role="alert" class="error" id="error" hidden></div><div class="runflex"><select name="grid" aria-label="' +
      t('掃描方式', 'Search method') +
      '">' +
      options +
      '</select><button class="run" type="submit">' +
      ic('run') +
      t('執行分析', 'Run analysis') +
      '</button></div></div></form>'
    );
  }
  function layout() {
    setLang();
    main.innerHTML =
      header() +
      '<main class="wrap"><div class="headline"><h1>' +
      t('最差工況分析', 'Worst-case analysis') +
      '</h1><div class="local"><i></i>' +
      t('本機運算', 'Local compute') +
      '</div></div>' +
      nav() +
      '<div id="message" aria-live="polite"></div><div class="workspace"><aside class="panel" id="parameters">' +
      btn(
        'params',
        ic('tune') +
          '<span>' +
          config[s.kind].name +
          ' · ' +
          t('編輯規格', 'Edit inputs') +
          '</span>' +
          ic('down'),
        'toggle',
        'aria-expanded="' + showParams + '" aria-controls="inputs"'
      ) +
      settings() +
      '</aside>' +
      '<div id="out"></div></div><footer>PE.LAB &nbsp; / &nbsp; WCA 1.0 <span>' +
      t('僅供設計初估，請以實測覆核。', 'Preliminary estimates. Verify on hardware.') +
      '</span></footer></main>';
    $('#parameters').classList.toggle('opened', showParams);
    $('[aria-pressed="true"]').scrollIntoView({ block: 'nearest', inline: 'nearest' });
    $('#inputs').addEventListener('submit', (ev) => {
      ev.preventDefault();
      run(true);
    });
    $('#inputs').addEventListener('input', edits);
    if (!dirty) run(false);
    else flag();
    if (bootError)
      $('#message').textContent =
        A.describeError(['format']) + ' ' + t('目前顯示示例。', 'Showing example inputs.');
  }
  function edits() {
    const f = $('#inputs');
    for (const input of f.elements) {
      if (!input.name) continue;
      if (input.tagName === 'SELECT') {
        s[input.name] = input.value;
        continue;
      }
      const [key, i] = input.name.split(':');
      const value = Number.isFinite(input.valueAsNumber) ? input.valueAsNumber : null;
      if (i != null) s.ranges[key][+i] = value;
      else s.fixed[key] = value;
    }
    flag();
  }
  function flag() {
    dirty = true;
    bootError = false;
    $('#message').textContent = '';
    if (!file && location.hash.startsWith('#wca='))
      history.replaceState(null, '', location.pathname + location.search);
    $('#out').innerHTML =
      '<div class="panel pending">' +
      ic('tune') +
      '<h2>' +
      t('規格已變更', 'Inputs changed') +
      '</h2><p>' +
      t('請重新分析以更新所有圖表及限制檢查。', 'Run again to refresh plots and checks.') +
      '</p>' +
      btn('run', ic('run') + t('執行分析', 'Run analysis'), 'run') +
      '</div>';
    for (const node of document.querySelectorAll('.needs-result,.needs-valid')) node.disabled = true;
    setError(false);
  }
  function setError(focus) {
    const err = A.checked(s);
    const box = $('#error');
    box.hidden = !err;
    for (const row of document.querySelectorAll('.invalid')) row.classList.remove('invalid');
    if (err) {
      box.textContent = A.describeError(err, s.kind);
      const a = $('[data-key="' + err[1] + '"]');
      if (a) {
        a.classList.add('invalid');
        if (focus) {
          $('#parameters').classList.add('opened');
          if (a.closest('details')) a.closest('details').open = true;
          a.querySelector('input').focus();
        }
      }
    }
    return !!err;
  }
  function presets() {
    const k = s.kind;
    const items = [
      ['default', t('還原示例規格', 'Restore example'), config[k][lang]],
      [
        'nom',
        t('只算目前標稱點', 'Current nominal only'),
        t('將每列上下限設為標稱值。', 'Fix all ranges at their nominal values.'),
      ],
    ];
    if (k === 'buck')
      items.push(
        ['400', '12 V → 5 V · 400 mA', '500 kHz · 10 µH · CCM'],
        ['200', '12 V → 5 V · 200 mA', '500 kHz · 10 µH · DCM']
      );
    if (k === 'chain')
      items.push([
        'chain6',
        '6 kW · 48 V',
        t(
          '全橋示例，母線電容與槽路阻抗等比例調整。',
          'Full bridge with scaled capacitance and tank impedance.'
        ),
      ]);
    if (k === 'llc') items.push(['tight', t('縮窄頻帶', 'Tight controller band'), '155 – 175 kHz']);
    if (k === 'pfc') items.push(['tt', 'Totem-Pole · 3 kW', '180 – 264 V RMS']);
    openDialog(
      t('載入分析條件', 'Load a case'),
      '<p>' +
        t('會取代這個頁籤的輸入。', 'This replaces inputs on the current tab.') +
        '</p>' +
        items.map(([id, name, note]) => menu('preset:' + id, name, note)).join('')
    );
  }
  function applyPreset(key) {
    if (key === 'nom') {
      for (const [k, v] of Object.entries(s.ranges)) s.ranges[k] = [v[1], v[1], v[1]];
      if (A.checked(s)) {
        dirty = true;
        showParams = true;
      }
    } else {
      s = A.defaults(s.kind);
      if (key === '400' || key === '200')
        for (const [k, a] of Object.entries(s.ranges))
          s.ranges[k] = Array(3).fill(k === 'io' ? Number(key) / 1000 : a[1]);
      if (key === 'tight') Object.assign(s.fixed, { fmin: 155, fmax: 175 });
      if (key === 'tt') s.pfcType = 'tt';
      if (key === 'chain6') {
        for (const [k, mult] of Object.entries({ power: 2, cb: 2, l: 0.5, lr: 0.5, lm: 0.5, cr: 2 }))
          s.ranges[k] = s.ranges[k].map((v) => v * mult);
        s.fixed.pkLim *= 2;
        s.fixed.irLim *= 2;
      }
    }
    change(s);
  }
  function run(user) {
    if (setError(user)) return;
    try {
      r = A.scan(s);
    } catch {
      flag();
      $('#error').hidden = false;
      $('#error').textContent = A.describeError(['numeric']);
      return;
    }
    dirty = false;
    for (const node of document.querySelectorAll('.needs-result,.needs-valid')) node.disabled = false;
    const g = r.groups.main;
    if (s.kind === 'chain' && r.groups.tank.stats.linkedHold) choose('tank', 'linkedHold');
    else
      choose(
        'main',
        g.fail && g.kind === 'pfc' && g.stats.headroom ? 'headroom' : g.keys.find((k) => g.stats[k]) || ''
      );
    if (user) {
      // Counts the action only, never inputs or results. No-op without consent and in the offline file.
      window.PE5?.track('calc_run', { tool_id: 'wca', action: 'manual', result_state: 'valid' });
      if (innerWidth <= 860) {
        showParams = false;
        syncToggle();
      }
      if (innerWidth <= 860) $('#parameters').scrollIntoView({ block: 'start' });
      else $('#out').scrollIntoView({ block: 'start' });
      toast(t('已完成 ', 'Completed ') + count(r.total) + t(' 次工況評估', ' evaluations'));
    }
  }

  function choose(id, key, dir, example) {
    const g = r.groups[id];
    const st = g.stats[key],
      d = dir || st?.dir;
    const w = example ? g.samples[example] : st ? A.extreme(st, d) : Object.values(g.samples)[0];
    sel = { id, key, dir: d, w, example };
    plotKey =
      key === 'linkedHold' || (key === 'hold' && w.r.low)
        ? 'hold'
        : g.kind === 'llc'
          ? 'llc'
          : g.kind === 'pfc'
            ? 'pfc'
            : ['boundary', 'ccm', 'critL'].includes(key) && s.ranges.vin[0] !== s.ranges.vin[2]
              ? 'map'
              : 'dc';
    result();
  }
  function cards() {
    let ids = {
      chain: [
        ['tank', 'linkedHold'],
        ['main', 'hold'],
        ['tank', 'margin'],
        ['main', 'pk'],
        ['main', 'low'],
      ],
      pfc: [
        ['main', 'pk'],
        ['main', 'ripple'],
        ['main', 'hold'],
        ['main', 'headroom'],
        ['main', 'iLine'],
      ],
      llc: [
        ['main', 'margin'],
        ['main', 'crPk'],
        ['main', 'ir'],
        ['main', 'band'],
        ['main', 'need'],
      ],
      flyback: [
        ['main', 'pk'],
        ['main', 'swV'],
        ['main', 'bPk'],
      ],
    }[s.kind] || [
      ['main', 'pk'],
      ['main', 'ccm'],
      ['main', 'ripple'],
    ];
    const hits = ids.filter(([id, key]) => r.groups[id].stats[key]).slice(0, 3);
    return (
      '<div class="cards">' +
      hits
        .map(([id, k]) => {
          const g = r.groups[id],
            v = g.stats[k],
            dir = v.dir;
          const alert = v.bad > 0;
          const goal = v.limit != null ? (v.dir === 'min' ? '≥ ' : '≤ ') + fmt(k, v.limit) : '';
          return (
            '<button data-choice="' +
            id +
            ':' +
            k +
            ':' +
            dir +
            '" class="kpi ' +
            (alert ? 'alert ' : '') +
            (sel.key === k && sel.id === id && !sel.example ? 'active' : '') +
            '"><span>' +
            (s.kind === 'chain' && k === 'margin'
              ? t('穩態增益裕量', 'Steady margin')
              : label(k, g.kind, s)) +
            '</span><strong>' +
            n(v[dir], 4) +
            ' <small>' +
            A.unit(k) +
            '</small></strong>' +
            '<span class="kmeta">' +
            (alert ? ic('issue') : '') +
            (goal || dir.toUpperCase()) +
            '</span></button>'
          );
        })
        .join('') +
      '</div>'
    );
  }
  function focusText() {
    const { key, id, dir, w, example } = sel;
    if (!w) return '';
    const { p, r: o, source } = w;
    const g = r.groups[id];
    if (example) return mode(o.mode) + ' · ' + t('代表點', 'Sample');
    if (key === 'linkedHold') {
      if (o.mode !== 'IND')
        return t(
          '谷值已無感性穩壓解，無法計入保持時間。',
          'No inductive root at the trough. No hold-up credited.'
        );
      if (p.vin <= p.cut)
        return t(
          '谷值已到達或低於截止電壓，無保持裕量。',
          'Trough at or below cutoff. No hold-up available.'
        );
      const end = Math.max(p.cut, o.vFloor),
        a = n(p.vin),
        b = n(end);
      return t(
        '母線從 ' +
          a +
          ' V 降到 ' +
          b +
          ' V，' +
          (o.vFloor > p.cut ? 'LLC 增益已達上限。' : '到達截止電壓。'),
        'Bus falls from ' +
          a +
          ' V to ' +
          b +
          ' V. ' +
          (o.vFloor > p.cut ? 'LLC runs out of gain first.' : 'The specified cutoff is reached first.')
      );
    }
    if (g.kind === 'pfc' && key === 'pk')
      return t(
        '電流峰值出現在 ' + o.pkDeg + '°，同組最大漣波在 ' + o.rippleDeg + '°。',
        'Peak current at ' + o.pkDeg + '°, maximum ripple at ' + o.rippleDeg + '° for this case.'
      );
    if (g.kind === 'pfc' && key === 'ripple')
      return t(
        '最大漣波在 ' + o.rippleDeg + '°，並非固定在交流峰頂。',
        'Maximum ripple at ' + o.rippleDeg + '°. This need not coincide with line crest.'
      );
    if (g.kind === 'llc')
      return (
        t('需求增益 ', 'Gain needed ') +
        n(o.need) +
        '× · ' +
        t('感性區可用範圍 ', 'Available inductive range ') +
        (o.gMax == null ? '—' : n(o.gMin) + ' – ' + n(o.gMax) + '×')
      );
    if (key === 'ccm' || key === 'critL' || key === 'boundary')
      return (
        t('臨界負載 ', 'Boundary ') +
        n(o.boundary) +
        ' A · ' +
        t('模型谷值 ', 'Modeled valley ') +
        n(o.valley) +
        ' A · ' +
        t('臨界有效電感 ', 'Critical L ') +
        n(o.critL) +
        ' µH'
      );
    return A.condition(s, w).slice(0, 4).join('  /  ') || A.condition(s, w, true).slice(0, 3).join('  /  ');
  }
  function plotControl() {
    const g = r.groups[sel.id],
      w = sel.w;
    let list = [];
    if (g.kind === 'llc') list = [['llc', t('增益', 'Gain')]];
    else if (g.kind === 'pfc') list = [['pfc', t('相位', 'Phase')]];
    else
      list = [
        ['dc', t('波形', 'Waveform')],
        ...(s.ranges.vin[0] === s.ranges.vin[2] ? [] : [['map', t('邊界', 'Boundary')]]),
      ];
    if (w?.r.linkedHold != null || w?.r.hold != null) list.unshift(['hold', t('保持', 'Hold-up')]);
    return (
      '<div class="segment">' +
      list
        .map(([id, name]) => btn('plot:' + id, name, '', 'aria-pressed="' + (id === plotKey) + '"'))
        .join('') +
      '</div>'
    );
  }
  function graph() {
    if (!sel.w) return '';
    const title = sel.example ? mode(sel.example) : label(sel.key, r.groups[sel.id].kind, s);
    const value = sel.example ? '' : fmt(sel.key, sel.w.r[sel.key]);
    const group = A.title(s, sel.id);
    const detail = A.condition(s, sel.w, true);
    return (
      '<section class="panel graph" id="plotpoint"><div class="graphbar"><div><span class="over">' +
      group +
      ' &nbsp; / &nbsp; ' +
      (sel.example ? 'CASE' : sel.dir.toUpperCase()) +
      '</span><h2>' +
      title +
      ' <b>' +
      value +
      '</b></h2></div>' +
      plotControl() +
      '</div>' +
      '<p class="explain">' +
      focusText() +
      '</p><div id="viz"></div>' +
      '<details class="where"><summary>' +
      ic('cross') +
      t('查看完整工況', 'Inspect conditions') +
      ' <small>' +
      mode(sel.w.r.mode) +
      '</small></summary><div class="chips">' +
      detail.map((a) => '<span>' + a + '</span>').join('') +
      '</div>' +
      '<p>' +
      t(
        '這是符合所選結果的一組參數。點下表的最小或最大值可切換。',
        'One of the cases matching this result. Select any minimum or maximum below to switch.'
      ) +
      '</p></details></section>'
    );
  }
  function paint() {
    const el = $('#viz');
    if (!el) return;
    chart = A.chart(plotKey, sel.w, s, r, sel.key);
    if (!chart) {
      el.innerHTML =
        '<p class="notice">' +
        t(
          '此工況沒有可用的曲線。請先核對母線與輸入範圍。',
          'No curve for this case. Check bus and input range.'
        ) +
        '</p>';
      return;
    }
    el.innerHTML =
      '<div class="plotcaption">' +
      chart.title +
      '</div>' +
      A.draw(chart, el.clientWidth) +
      '<div class="legend">' +
      A.readout(chart, chart.mark) +
      '</div><p class="hint">' +
      chart.note +
      '</p>';
    const svg = el.querySelector('svg');
    const { W, l, end } = chart.geom;
    const cursor = svg.querySelector('.cursor');
    const update = (pos) => {
      cursor.setAttribute('visibility', 'visible');
      cursor.setAttribute('transform', 'translate(' + pos + ' 0)');
      const x = chart.x[0] + ((pos - l) / (end - l)) * (chart.x.at(-1) - chart.x[0]);
      el.querySelector('.legend').innerHTML = A.readout(chart, x);
    };
    svg.onpointermove = svg.onpointerdown = (ev) => {
      const b = svg.getBoundingClientRect();
      update(Math.min(end, Math.max(l, (W * (ev.clientX - b.left)) / b.width)));
    };
    svg.onpointerleave = () => {
      cursor.setAttribute('visibility', 'hidden');
      el.querySelector('.legend').innerHTML = A.readout(chart, chart.mark);
    };
  }
  function headline(grade, state) {
    const o = r.groups.outage;
    if (s.kind === 'chain' && o.fail && !r.groups.tank.fail && !r.groups.main.fail)
      return t('截止點無解 ', 'Infeasible at cutoff: ') + o.fail + '/' + o.count;
    return state;
  }
  function result() {
    const [grade, state] = A.summary(s, r);
    const warns = A.warnings(s, r);
    const g = r.groups[sel.id],
      k = s.kind;
    const counts =
      count(r.total) +
      t(' 次工況評估', ' evaluations') +
      ' · ' +
      gridName(s.grid) +
      (hasP(k) ? ' / ' + r.step + '°' : '');
    const captionText =
      s.kind === 'chain'
        ? t('前級、後級與截止點分開計數。', 'Counts cover PFC, LLC and cutoff separately.')
        : '';
    const reason = t('點選數值查看工況。', 'Select a value to inspect its case.');
    const stages = Object.keys(r.groups)
      .map((id) =>
        btn(
          'stage:' + id,
          A.title(s, id) + ' <small>' + count(r.groups[id].count) + '</small>',
          '',
          'aria-pressed="' + (id === sel.id) + '"'
        )
      )
      .join('');
    const modes = Object.entries(g.modes)
      .map(([m, v]) =>
        btn(
          'mode:' + m,
          mode(m) + ' <strong>' + count(v) + '</strong>',
          'mode',
          'aria-pressed="' + (sel.example === m) + '"'
        )
      )
      .join('');
    const brief = hasL(k)
      ? t('FHA 感性區不保證 ZVS。', 'Inductive FHA operation does not establish ZVS.')
      : k === 'flyback'
        ? t('理想應力未含漏感尖峰。', 'Ideal stress omits leakage spikes.')
        : k === 'pfc'
          ? t('未建模零交越換流。', 'Zero-crossing commutation omitted.')
          : k === 'inv'
            ? t('單開關反相輸出，Vo 填絕對值。', 'Inverting only. Enter |Vo|.')
            : t('單向定頻模型，不含反向電流。', 'Fixed frequency, no reverse current.');
    $('#out').innerHTML =
      '<div class="status"><strong class="grade' +
      grade +
      '">' +
      ic(grade ? 'issue' : 'check') +
      headline(grade, state) +
      '</strong><span>' +
      counts +
      '</span></div>' +
      cards() +
      graph() +
      '<details class="panel risk grade' +
      grade +
      '"><summary>' +
      ic(grade ? 'issue' : 'check') +
      '<span>' +
      t('判讀與限制', 'Review notes') +
      ' · ' +
      warns.length +
      '</span><small>' +
      brief +
      '</small></summary><div><ul>' +
      warns.map((a) => '<li>' + a + '</li>').join('') +
      '</ul><p>' +
      captionText +
      t('樣點僅供初估，請核對時域模擬與實測。', 'Sampled estimates only. Check simulation and hardware.') +
      '</p></div></details>' +
      '<section class="panel results"><div class="bar"><h2>' +
      t('極值與限制', 'Extrema & limits') +
      '</h2><small>' +
      reason +
      '</small></div>' +
      (k === 'chain' ? '<div class="stages">' + stages + '</div>' : '') +
      '<div class="modes">' +
      modes +
      '</div>' +
      (g.fail
        ? '<p class="notice">' +
          g.fail +
          t(
            ' 組缺少有效解。部分數值僅涵蓋可用工況。',
            ' cases without a valid solution. Some metrics cover eligible cases only.'
          ) +
          '</p>'
        : '') +
      A.table(s, sel.id, g, true, sel) +
      '<div class="endnote">' +
      (g.kind === 'pfc'
        ? t('¹ 電壓平方差最小處的電壓差。', '¹ Voltage gap where squared-voltage difference is smallest.')
        : '') +
      (sel.id === 'tank'
        ? t('兩級保持上限只檢查同負載最低谷值。', 'Coupled hold-up uses only the lowest trough per load.')
        : '') +
      '</div></section>' +
      '<details class="panel more"><summary>' +
      t('單因子敏感度', 'One-at-a-time sensitivity') +
      '</summary><div>' +
      A.sensitivity(s, r) +
      '</div></details>' +
      '<details class="panel more"><summary>' +
      t('公式、掃描方法與假設', 'Equations, method & assumptions') +
      '</summary><div>' +
      A.notesHTML(s, r) +
      '</div></details>';
    paint();
  }

  function syncToggle() {
    $('#parameters').classList.toggle('opened', showParams);
    $('.toggle').setAttribute('aria-expanded', String(showParams));
  }
  function openDialog(title, content) {
    dialog.innerHTML =
      '<div class="bar"><h2 id="dialogTitle">' +
      title +
      '</h2>' +
      btn('close', ic('close'), 'plain', 'aria-label="' + t('關閉', 'Close') + '"') +
      '</div><div class="dialogBody">' +
      content +
      '</div>';
    if (!dialog.open) dialog.showModal();
  }
  function menu(act, title, note) {
    return btn(act, '<span><b>' + title + '</b><small>' + note + '</small></span>' + ic('arrow'), 'menu');
  }
  function tolerance(key) {
    const f = fields[key];
    openDialog(
      fieldText(key, s.kind) + ' · ' + f.abbr,
      '<label class="fixed">' +
        t('標稱值', 'Nominal') +
        '<input id="nominal" type="number" step="any" inputmode="decimal" value="' +
        (s.ranges[key][1] ?? '') +
        '"><small>' +
        f.unit +
        '</small></label>' +
        '<label class="fixed">' +
        t('對稱公差', 'Tolerance') +
        '<input id="pct" type="number" step="any" inputmode="decimal" min="0" max="100" value="10"><small>%</small></label>' +
        '<p class="note">' +
        t('設成 0% 可固定這一列。', 'Set 0% for a fixed value.') +
        '</p><p id="tolerror" class="bad" role="alert"></p>' +
        btn('set:' + key, t('帶入規格', 'Apply'), 'run')
    );
  }
  function setTolerance(key) {
    const a = $('#nominal').valueAsNumber,
      p = $('#pct').valueAsNumber;
    const f = fields[key];
    const arr = [+(a * (1 - p / 100)).toPrecision(12), a, +(a * (1 + p / 100)).toPrecision(12)];
    if (
      !(p >= 0 && p <= 100) ||
      arr.some((v) => !Number.isFinite(v) || v < f.lo || v > f.hi) ||
      arr[0] > arr[1] ||
      arr[1] > arr[2]
    ) {
      $('#tolerror').textContent =
        t('請核對標稱值和公差，範圍需落在 ', 'Check nominal and tolerance. Allowed range ') +
        f.lo +
        ' – ' +
        f.hi +
        ' ' +
        f.unit;
      return;
    }
    arr.forEach((v, i) => {
      $('#inputs').elements.namedItem(key + ':' + i).value = v;
    });
    dialog.close();
    edits();
  }
  function change(next) {
    bootError = false;
    if (s.kind !== next.kind) drafts.set(s.kind, { s, dirty });
    s = next;
    dirty = !!A.checked(s);
    showParams = dirty;
    if (!file && location.hash) history.replaceState(null, '', location.pathname + location.search);
    if (dialog.open) dialog.close();
    layout();
    window.scrollTo(0, 0);
  }
  function download(type) {
    if (dirty || A.checked(s)) return;
    const data = type === 'json' ? A.pack(s) : type === 'csv' ? A.exportCSV(s, r) : A.report(s, r);
    const mime = { html: 'text/html', json: 'application/json', csv: 'text/csv' }[type];
    const url = URL.createObjectURL(new Blob([data], { type: mime + ';charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = 'PELAB-WCA-' + s.kind + '-v1.' + type;
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
    dialog.close();
  }
  function packetURL() {
    const hash = btoa(A.pack(s)).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
    return location.origin + location.pathname + '#wca=' + hash;
  }
  function share() {
    if (file || dirty) return;
    openDialog(
      t('分享參數', 'Share settings'),
      '<p>' +
        t(
          '連結包含所有輸入值和限制。請勿分享機密設計。接收者會在本機重新計算。',
          'The link includes all inputs and limits. Avoid sharing confidential designs. The receiver recalculates locally.'
        ) +
        '</p>' +
        '<textarea id="link" aria-label="URL" rows="4" readonly></textarea>' +
        btn('copy', t('複製連結', 'Copy link'), 'run')
    );
    $('#link').value = packetURL();
  }
  function loadHash() {
    if (!location.hash.startsWith('#wca=')) return;
    try {
      const h = location.hash.slice(5);
      if (h.length > 16000 || !/^[\w-]+$/.test(h)) throw Error('format');
      s = A.unpack(atob(h.replaceAll('-', '+').replaceAll('_', '/')));
      dirty = false;
      fromPacket = true;
    } catch {
      bootError = true;
    }
  }
  function updatePlot() {
    const old = $('.graph');
    if (!old) return;
    old.outerHTML = graph();
    paint();
  }
  function jump() {
    const node = $('#plotpoint') || $('.results');
    if (node.getBoundingClientRect().top < 0 || node.getBoundingClientRect().bottom > innerHeight)
      node.scrollIntoView({ block: 'start' });
  }
  document.addEventListener('click', async (ev) => {
    const target = ev.target.closest('button');
    // The consent panel has its own data-choice buttons.
    if (!target || target.disabled || target.closest('#pe-consent')) return;
    if (target.dataset.choice) {
      if (dirty) return;
      choose(...target.dataset.choice.split(':'));
      jump();
      return;
    }
    const [action, key] = (target.dataset.action || '').split(':');
    switch (action) {
      case 'lang':
        lang = lang === 'en' ? 'zh' : 'en';
        A.setLang(lang);
        try {
          if (!file) localStorage.setItem('pelab-lang', lang);
        } catch {}
        {
          const old = sel,
            prior = plotKey;
          layout();
          if (!dirty && old) {
            choose(old.id, old.key, old.dir, old.example);
            plotKey = prior;
            updatePlot();
          }
        }
        document.dispatchEvent(new CustomEvent('pelab:lang'));
        break;
      case 'tab':
        if (s.kind !== key) {
          const d = drafts.get(key);
          change(d?.s ?? A.defaults(key));
          if (d?.dirty) {
            showParams = true;
            syncToggle();
            flag();
          }
        }
        break;
      case 'reset':
        presets();
        break;
      case 'preset':
        applyPreset(key);
        break;
      case 'close':
        dialog.close();
        break;
      case 'tolerance':
        tolerance(key);
        break;
      case 'set':
        setTolerance(key);
        break;
      case 'params':
        showParams = !showParams;
        syncToggle();
        break;
      case 'run':
        run(true);
        break;
      case 'plot':
        plotKey = key;
        updatePlot();
        break;
      case 'stage': {
        const g = r.groups[key];
        choose(key, g.keys.find((k) => g.stats[k]) || '');
        $('.results').scrollIntoView({ block: 'start' });
        break;
      }
      case 'mode':
        choose(sel.id, '', null, key);
        jump();
        break;
      case 'export':
        openDialog(
          t('匯出分析', 'Export analysis'),
          '<p>' +
            A.typeText(s) +
            ' · ' +
            A.summary(s, r)[1] +
            '</p>' +
            menu(
              'save:html',
              'HTML · ' + t('設計審查報告', 'Design review'),
              t(
                '附工況、警告與公式。瀏覽器可列印 PDF。',
                'Includes conditions, warnings and equations. Print to PDF in your browser.'
              )
            ) +
            menu(
              'save:csv',
              'CSV · ' + t('極值表', 'Extrema'),
              t('完整精度和各極值對應的輸入。', 'Full precision with input conditions.')
            ) +
            menu(
              'save:json',
              'JSON · ' + t('可重算規格', 'Editable case'),
              t('保留輸入與門檻，載入時重新計算。', 'Saves settings and limits. Recomputes on load.')
            )
        );
        break;
      case 'save':
        download(key);
        break;
      case 'import':
        $('#upload').click();
        break;
      case 'share':
        share();
        break;
      case 'copy':
        {
          const l = $('#link');
          l.focus();
          l.select();
          try {
            await navigator.clipboard.writeText(l.value);
            dialog.close();
            toast(t('已複製連結。', 'Link copied.'));
          } catch {
            toast(t('請手動複製選取的連結。', 'Copy the selected text manually.'));
          }
        }
        break;
    }
  });
  $('#upload').addEventListener('change', async (ev) => {
    const f = ev.target.files[0];
    ev.target.value = '';
    if (!f) return;
    try {
      if (f.size > 12000) throw Error();
      const design = A.unpack(await f.text());
      change(design);
      toast(t('已載入並重新計算。', 'Imported and recalculated.'));
    } catch {
      toast(A.describeError(['format']));
    }
  });
  let repaint;
  addEventListener('resize', () => {
    clearTimeout(repaint);
    repaint = setTimeout(paint, 100);
  });
  addEventListener('hashchange', () => {
    if (location.hash.startsWith('#wca=')) location.reload();
  });
  loadHash();
  layout();
  if (fromPacket) toast(t('已載入分享參數並重算。', 'Shared case recalculated.'));
})(globalThis.PEWCA);
