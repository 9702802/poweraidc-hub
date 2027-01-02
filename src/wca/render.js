(function (A) {
  'use strict';
  const { label, met, t, mode, caption, number: num, count, fields, fieldText, config, gridName } = A;
  const unit = (k) => met[k][2],
    fmt = (k, v) => num(v) + (unit(k) ? ' ' + unit(k) : '');
  const title = (s, id) => (s.kind === 'chain' ? caption(id) : config[s.kind].name);
  const names = (s, id, k, g) => label(k, g.kind, s);
  const extreme = (stat, dir = stat.dir) => (dir === 'max' ? stat.hi : stat.lo);
  function condition(s, w, verbose = false) {
    const source = w.source;
    const z = { ...source?.p, ...w.p };
    const parts = [];
    const keys = [
      ...(s.kind === 'chain' && source ? ['vin'] : []),
      ...Object.keys(s.ranges),
      ...(verbose ? Object.keys(s.fixed) : []),
    ];
    for (const k of keys) {
      if (z[k] === undefined) continue;
      if (!verbose && s.ranges[k]?.[0] === s.ranges[k]?.[2]) continue;
      let name = k === 'l' && s.kind === 'flyback' ? 'Lm' : fields[k].abbr;
      if (source && k === 'vin') name = 'Vin LLC';
      parts.push(name + ' ' + num(z[k], 7) + (fields[k].unit ? ' ' + fields[k].unit : ''));
    }
    if (source) parts.push(source.phase === null ? 'Vcut' : 'θ ' + source.phase + '°');
    if (w.r.pkDeg != null)
      parts.push(
        'θ Ipk ' + w.r.pkDeg + '°',
        'θ ΔI ' + w.r.rippleDeg + '°',
        'θ ΔV² ' + num(w.r.headDeg) + '°'
      );
    return parts;
  }
  function statusOf(k, v, g) {
    if (v.bad) return k === 'ccm' ? 'DCM' : t('越限', 'Outside');
    if (k === 'ccm' && g.modes.BCM) return 'BCM';
    if (v.count < g.count && k !== 'linkedHold') return t('部分', 'Partial');
    if (v.limit != null) return t('範圍內', 'Inside');
    return '—';
  }
  const limitText = (st) => (st.limit == null ? '—' : (st.dir === 'min' ? '≥ ' : '≤ ') + num(st.limit, 7));
  function table(s, id, g, interactive = true, select = {}) {
    if (!g.count)
      return (
        '<p class="notice">' +
        t('缺少可用工況，請核對前級。', 'No eligible cases. Review the input stage.') +
        '</p>'
      );
    const button = (k, v, dir) =>
      interactive
        ? '<button data-choice="' +
          id +
          ':' +
          k +
          ':' +
          dir +
          '" aria-label="' +
          label(k, g.kind, s) +
          ' ' +
          dir +
          ' ' +
          num(v[dir], 6) +
          ' ' +
          unit(k) +
          '">' +
          num(v[dir], 6) +
          '</button>'
        : num(v[dir], 7);
    return (
      '<div class="scroll-table"><table class="metric"><thead><tr><th>' +
      t('量測項目', 'Metric') +
      '</th><th>MIN</th><th>MAX</th><th>' +
      t('限制', 'Limit') +
      '</th><th>' +
      t('狀態', 'Check') +
      '</th></tr></thead><tbody>' +
      g.keys
        .map((k) => {
          const v = g.stats[k],
            name = names(s, id, k, g);
          if (!v)
            return (
              '<tr><th>' + name + '</th><td colspan="4">' + t('無有效解', 'Not available') + '</td></tr>'
            );
          const cls = v.bad ? (k === 'ccm' ? 'warn' : 'bad') : '';
          return (
            '<tr class="' +
            (select.key === k && select.id === id ? 'chosen' : '') +
            '"><th>' +
            name +
            ' <small>' +
            unit(k) +
            '</small>' +
            (interactive && (v.limit !== null || v.count < g.count)
              ? '<span class="compact-check ' +
                cls +
                '">' +
                (v.limit === null ? '' : limitText(v) + ' · ') +
                statusOf(k, v, g) +
                '</span>'
              : '') +
            '</th><td>' +
            button(k, v, 'min') +
            '</td><td>' +
            button(k, v, 'max') +
            '</td><td>' +
            limitText(v) +
            '</td><td class="' +
            cls +
            '">' +
            statusOf(k, v, g) +
            '</td></tr>'
          );
        })
        .join('') +
      '</tbody></table></div>'
    );
  }
  function sensitivity(s, r) {
    const span = Math.max(...r.sens.map((a) => a.size || 0), 1e-12);
    const pct = r.scoreKey === 'margin';
    return (
      '<p class="note">' +
      t(
        '改變一個參數，其餘維持標稱。顯示相對標稱結果的變化。',
        'One parameter varies while all others stay nominal. Changes are relative to the nominal result.'
      ) +
      ' ' +
      (s.kind === 'chain' ? t('以同負載的母線谷值為準。', 'At each load’s bus trough. ') : '') +
      ' ' +
      t('基準', 'Reference') +
      ' · ' +
      label(r.scoreKey, s.kind, s) +
      ' ' +
      fmt(r.scoreKey, r.center) +
      '</p>' +
      (r.sens.length
        ? '<div class="sense"><div><span>' +
          t('變數', 'Variable') +
          '</span><span>MIN</span><span>' +
          t('影響幅度', 'Impact') +
          '</span><span>MAX</span></div>' +
          r.sens
            .map(({ key, low, high }) => {
              const val = (x) => (x == null || r.center == null ? null : x - r.center);
              const text = (x) => (x == null ? '—' : (x > 0 ? '+' : '') + num(x, 3) + (pct ? ' pp' : ' A'));
              const bar = (v, i) =>
                v === null
                  ? ''
                  : '<i style="top:' +
                    i +
                    'px;left:' +
                    (50 + (Math.min(0, v) * 50) / span) +
                    '%;width:' +
                    (Math.abs(v) * 50) / span +
                    '%"></i>';
              return (
                '<div><strong>' +
                fields[key].abbr +
                '</strong><span>' +
                text(val(low)) +
                '</span><span class="track">' +
                bar(val(low), 4) +
                bar(val(high), 13) +
                '</span><span>' +
                text(val(high)) +
                '</span></div>'
              );
            })
            .join('') +
          '</div>'
        : '<p>' + t('所有參數固定。', 'All settings are fixed.') + '</p>') +
      '<small>' +
      t('— 表示無法比較。', '— means not comparable.') +
      (pct ? t(' pp 為百分點。', ' pp = percentage points.') : '') +
      '</small>'
    );
  }
  function notesHTML(s, r) {
    return A.notes(s, r)
      .map(([name, rows]) => '<h3>' + name + '</h3>' + rows.map((v) => '<p>' + v + '</p>').join(''))
      .join('');
  }
  function specHTML(s) {
    return (
      '<table><thead><tr><th>' +
      t('參數', 'Parameter') +
      '</th><th>MIN</th><th>NOM</th><th>MAX</th></tr></thead><tbody>' +
      Object.entries({ ...s.ranges, ...s.fixed })
        .map(
          ([k, v]) =>
            '<tr><th>' +
            fieldText(k, s.kind) +
            ' · ' +
            fields[k].abbr +
            ' ' +
            fields[k].unit +
            '</th>' +
            (Array.isArray(v)
              ? v.map((x) => '<td>' + x + '</td>').join('')
              : '<td colspan="3">' + v + '</td>') +
            '</tr>'
        )
        .join('') +
      '</tbody></table>'
    );
  }
  function typeText(s) {
    return [
      config[s.kind].name,
      s.pfcType ? (s.pfcType === 'tt' ? 'Totem-Pole' : 'Bridge Boost') : '',
      s.bridge ? (s.bridge === 'hb' ? t('半橋', 'Half bridge') : t('全橋', 'Full bridge')) : '',
      gridName(s.grid),
    ]
      .filter(Boolean)
      .join(' · ');
  }
  function exportCSV(s, r) {
    const rows = [
      [
        'PE.LAB WCA 1.0',
        typeText(s),
        t('僅限模型樣點，詳見 HTML 報告。', 'Sampled model only. See HTML for assumptions.'),
      ],
    ];
    for (const msg of A.warnings(s, r)) rows.push(['WARNING', msg]);
    for (const [name, notes] of A.notes(s, r)) for (const n of notes) rows.push([name, n]);
    for (const [k, v] of Object.entries({ ...s.ranges, ...s.fixed }))
      rows.push(['input', k, fields[k].unit, ...(Array.isArray(v) ? v : [v])]);
    rows.push([
      'stage',
      'metric',
      'key',
      'unit',
      'limit',
      'violations',
      'applicable',
      'evaluated',
      'extreme',
      'value',
      'mode',
      'conditions',
    ]);
    for (const [id, g] of Object.entries(r.groups)) {
      for (const key of g.keys) {
        const v = g.stats[key];
        if (!v) {
          rows.push([id, label(key, g.kind, s), key, unit(key), 'N/A']);
          continue;
        }
        for (const dir of ['min', 'max']) {
          const w = extreme(v, dir);
          rows.push([
            id,
            label(key, g.kind, s),
            key,
            unit(key),
            limitText(v),
            v.bad,
            v.count,
            g.count,
            dir,
            v[dir],
            w.r.mode,
            condition(s, w, true).join(' / '),
          ]);
        }
      }
      for (const [m, w] of Object.entries(g.samples))
        rows.push(['sample', id, m, g.modes[m], condition(s, w, true).join(' / ')]);
    }
    return (
      '\uFEFF' +
      rows.map((row) => row.map((x) => '"' + String(x).replaceAll('"', '""') + '"').join(',')).join('\r\n')
    );
  }
  function report(s, r) {
    const en = document.documentElement.lang === 'en';
    const content = Object.entries(r.groups)
      .map(([id, g]) => {
        const name = title(s, id),
          modes = Object.entries(g.modes)
            .map(([m, n]) => mode(m) + ' × ' + count(n))
            .join(' · ');
        return (
          '<section><h2>' +
          name +
          ' · ' +
          count(g.count) +
          '</h2><p>' +
          modes +
          '</p>' +
          table(s, id, g, false) +
          Object.entries(g.samples)
            .map(
              ([m, w]) =>
                '<p><b>' +
                mode(m) +
                ' · ' +
                t('代表點', 'Example') +
                '</b> ' +
                condition(s, w, true).join(' / ') +
                '</p>'
            )
            .join('') +
          '<h3>' +
          t('最差條件與樣點覆蓋', 'Critical conditions and sample coverage') +
          '</h3>' +
          Object.entries(g.stats)
            .map(
              ([key, v]) =>
                '<p><b>' +
                label(key, g.kind, s) +
                ' ' +
                v.dir +
                ' ' +
                fmt(key, v[v.dir]) +
                '</b> · ' +
                t('計入 ', 'Included ') +
                v.count +
                '/' +
                g.count +
                ' · ' +
                t('越限 ', 'Violations ') +
                v.bad +
                '<br>' +
                condition(s, extreme(v), true).join(' / ') +
                '</p>'
            )
            .join('') +
          '</section>'
        );
      })
      .join('');
    const warnings = A.warnings(s, r);
    const st = r.groups.tank?.stats.linkedHold;
    const extra = st
      ? '<h2>' +
        t('兩級保持時間上限', 'Coupled hold-up bound') +
        ' · ' +
        fmt('linkedHold', st.min) +
        '</h2><p>Vlow ' +
        num(st.lo.p.vin) +
        ' V · Vcut ' +
        s.fixed.cut +
        ' V · Vgain ' +
        num(st.lo.r.vFloor) +
        ' V · tcap ' +
        num(st.lo.source.r.hold) +
        ' ms</p>'
      : '';
    return (
      '<!doctype html><html lang="' +
      (en ? 'en' : 'zh-Hant') +
      '"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>PE.LAB WCA · ' +
      config[s.kind].name +
      '</title><style>' +
      'body{margin:3% auto;padding:1rem;max-width:900px;font:14px/1.6 system-ui;color:#132536;overflow-wrap:anywhere}h1,h2{color:#123753;border-bottom:2px solid #178676}small{color:#46647a}table{width:100%;border-collapse:collapse;font-variant-numeric:tabular-nums}td,th{padding:.4rem;text-align:right;border-bottom:1px solid #beceda}th:first-child{text-align:left}.bad,.warn,li{color:#9b3d1a}p,tr{break-inside:avoid}h2,h3{break-after:avoid}section{break-before:page}@media(max-width:560px){table{font-size:11px}td,th{padding:3px}body{padding:8px}}@page{margin:14mm}@media print{body{font-size:10pt;margin:0}}' +
      '</style><h1>PE.LAB · WCA 1.0</h1><p>' +
      typeText(s) +
      ' · ' +
      new Date().toISOString() +
      ' · ' +
      r.total +
      ' ' +
      t('次工況評估', 'evaluations') +
      '</p>' +
      '<h2>' +
      A.summary(s, r)[1] +
      '</h2><p>' +
      t(
        '初步篩選。未驗證熱、安規、控制穩定性與實機容限。所有限制皆為使用者設定或示例值。',
        'Screening only. Heat, safety, control stability and hardware tolerance are unverified. All limits are examples or user inputs.'
      ) +
      '</p><ul>' +
      warnings.map((x) => '<li>' + x + '</li>').join('') +
      '</ul>' +
      extra +
      '<h2>' +
      t('輸入條件', 'Input conditions') +
      '</h2>' +
      specHTML(s) +
      content +
      '<section><h2>' +
      t('模型與適用範圍', 'Models & limitations') +
      '</h2>' +
      notesHTML(s, r) +
      '</section></html>'
    );
  }
  Object.assign(A, {
    unit,
    fmt,
    title,
    extreme,
    condition,
    table,
    sensitivity,
    notesHTML,
    typeText,
    exportCSV,
    report,
  });
})(globalThis.PEWCA);
