(function (A) {
  'use strict';
  const { t, number: num } = A,
    { min, max, sqrt } = Math;
  const mint = '#55e2c3',
    gold = '#ffd45e',
    blue = '#85bfff',
    red = '#ff9280',
    grey = '#a0b3c7';
  const line = (name, col, ys, dash = '') => ({ name, col, ys, dash });
  const make = (n, fn) => Array.from({ length: n + 1 }, (_, i) => fn(i / n));
  const fmt = (x) => num(x, 4);
  function chart(kind, w, s, r, key) {
    const { p, r: o, source } = w;
    if (kind === 'hold') {
      const pf = source?.p ?? p,
        b = A.bus(pf);
      if (!b.ok) return null;
      const cap = pf.cb * 1e-6;
      const xEnd = max(
        0.1,
        min((1.12 * 1e3 * cap * b.low ** 2) / (2 * b.pow), 1.1 * max(pf.holdLim, b.hold, 0.1))
      );
      const x = make(220, (f) => xEnd * f),
        f = o.vFloor ?? null;
      const volt = x.map((v) => sqrt(max(0, b.low * b.low - (2 * v * 0.001 * b.pow) / cap)));
      const y = [
        line(t('母線', 'Bus'), mint, volt),
        line(
          'Vcut',
          blue,
          x.map(() => pf.cut),
          '5 5'
        ),
      ];
      if (f !== null)
        y.push(
          line(
            t('增益下限所需母線', 'Gain floor'),
            gold,
            x.map(() => f),
            '5 5'
          )
        );
      const mark = o.linkedHold ?? b.hold;
      return {
        title: t('斷電後的母線電壓', 'Bus voltage after line loss'),
        x,
        y,
        unit: 'V',
        xlabel: 'ms',
        shades: [[mark, xEnd, red]],
        mark,
        tag: fmt(mark) + ' ms',
        zero: false,
        note: t(
          '固定功率放電。陰影從能量或增益限制開始，後段僅為延伸估算。',
          'Constant-power discharge. Shading begins at the energy or gain constraint. Beyond it the trace is an extrapolation.'
        ),
      };
    }
    if (kind === 'llc') {
      const a = A.tank(p),
        from = min(p.fmin, a.fz) * 0.88,
        end = max(p.fmax, a.fr) * 1.08;
      const x = [
        ...new Set(
          [...make(300, (u) => from + (end - from) * u), p.fmin, p.fmax, a.fz, a.fr, o.f, a.fp].filter(
            (v) => v >= from && v <= end
          )
        ),
      ].sort((a, b) => a - b);
      const g = x.map(a.gain);
      return {
        title: t('增益與工作頻率', 'Gain vs. frequency'),
        x,
        y: [
          line('M · FHA', mint, g),
          line(
            t('目標增益', 'Target'),
            gold,
            x.map(() => a.need),
            '6 4'
          ),
        ],
        unit: '×',
        xlabel: 'kHz',
        shades: [
          [from, a.fz, red],
          [max(a.fz, p.fmin), p.fmax, mint],
        ],
        mark: o.f ?? a.fz,
        tag: o.f ? fmt(o.f) + ' kHz' : '∠0° · ' + fmt(a.fz),
        zero: false,
        note: t(
          '紅底為容性區，綠底為頻率限制內的感性區。正相角仍須另驗 ZVS。',
          'Red marks capacitive operation. Teal marks the inductive controller band. Verify ZVS separately.'
        ),
      };
    }
    if (kind === 'pfc') {
      const q = A.pfc(p, r.step, true);
      if (!q.data) return null;
      const x = q.data.map((a) => a.deg);
      if (key === 'ripple')
        return {
          title: t('整流半週漣波', 'Ripple over a half-cycle'),
          x,
          y: [
            line(
              'ΔI p-p',
              mint,
              q.data.map((a) => a.r)
            ),
          ],
          unit: 'A',
          xlabel: '°',
          mark: q.rippleDeg,
          tag: fmt(q.ripple) + ' A',
          zero: true,
          note: t(
            '峰對峰漣波取自各相位內的開關週期。其最大值與電流峰值分開搜尋。',
            'Peak-to-peak switching ripple at each phase. The ripple maximum is searched independently of peak current.'
          ),
        };
      return {
        title: t('整流半週電流', 'Rectified half-cycle'),
        x,
        y: [
          line(
            t('峰值', 'Peak'),
            mint,
            q.data.map((a) => a.pk)
          ),
          line(
            t('平均', 'Mean'),
            gold,
            q.data.map((a) => a.i),
            '5 4'
          ),
          line(
            t('谷值', 'Valley'),
            blue,
            q.data.map((a) => a.bottom)
          ),
        ],
        unit: 'A',
        xlabel: '°',
        mark: q.pkDeg,
        tag: fmt(q.pk) + ' A',
        zero: true,
        note: t(
          '沿整流半週追蹤開關週期內的峰值、平均與谷值，另一半週按對稱模型計算。',
          'Cycle peak, mean and valley over one rectified half-cycle. The other half is symmetric.'
        ),
      };
    }
    if (kind === 'map') {
      const [lo, , hi] = s.ranges.vin;
      if (lo === hi) return null;
      const x = make(180, (u) => lo + (hi - lo) * u);
      const curve = (caseP) => x.map((vin) => A.dc(s.kind, { ...caseP, vin }).boundary);
      const z = { ...p, l: s.ranges.l[0], fs: s.ranges.fs[0] };
      const io = s.ranges.io[0];
      return {
        title: t('導通邊界與輸入電壓', 'Conduction boundary vs. input'),
        x,
        y: [
          line('Icrit · Lmin, fs min', mint, curve(z)),
          line('Icrit · Lnom, fs nom', blue, curve({ ...p, l: r.nom.l, fs: r.nom.fs }), '4 3'),
          line(
            'Io min',
            gold,
            x.map(() => io),
            '6 4'
          ),
        ],
        unit: 'A',
        xlabel: 'V',
        mark: p.vin,
        tag: fmt(p.vin) + ' V',
        zero: true,
        note: t(
          '固定此工況的 Vo。黃色負載線低於臨界曲線處會進入 DCM。',
          'Vo is held at the selected value. DCM occurs when the yellow load line is below the boundary.'
        ),
      };
    }
    const T = 1000 / p.fs;
    const x = [0],
      v = [o.valley];
    for (let i = 0; i < 2; i++) {
      x.push((i + o.duty / 100) * T, (i + 1 - o.idle / 100) * T);
      v.push(o.pk, o.valley);
      if (o.idle > 0) {
        x.push((i + 1) * T);
        v.push(0);
      }
    }
    return {
      title: t('兩個開關週期', 'Two switching cycles'),
      x,
      y: [
        line(s.kind === 'flyback' ? 'iLm' : 'iL', mint, v),
        line(
          'Ipk max',
          gold,
          x.map(() => p.pkLim),
          '6 4'
        ),
      ],
      unit: 'A',
      xlabel: 'µs',
      mark: x[1],
      tag: fmt(o.pk) + ' A',
      zero: true,
      shades: [0, 1].map((i) => [(i + 1 - o.idle / 100) * T, (i + 1) * T, blue]),
      note: t(
        '斜率由導通與關斷伏秒決定，藍底代表電感電流為零的區間。',
        'Ideal volt-second balance. Blue shading marks zero-current intervals.'
      ),
    };
  }
  function draw(c, width = 760) {
    if (!c)
      return '<p class="notice">' + t('此工況不適用這張圖。', 'Plot unavailable for this case.') + '</p>';
    const mobile = width < 520,
      W = max(300, min(1100, Math.round(width))),
      H = mobile ? 203 : 226;
    const l = mobile ? 45 : 57,
      top = 26,
      bot = H - 29,
      end = W - 19;
    const { x, y, shades = [], mark } = c,
      all = y.flatMap((a) => a.ys);
    let low = c.zero ? 0 : min(...all),
      high = max(...all);
    const gap = max(1e-8, high - low, Math.abs(high) * 0.025);
    if (!c.zero) low = max(0, low - gap * 0.14);
    high += gap * 0.16;
    const X = (x0) => l + ((x0 - x[0]) / (x[x.length - 1] - x[0])) * (end - l);
    const Y = (y0) => bot - ((y0 - low) / (high - low)) * (bot - top);
    const px = (v) => v.toFixed(2);
    const coords = (a) => a.ys.map((v, i) => px(X(x[i])) + ',' + px(Y(v))).join(' ');
    const pos = min(end, max(l, X(mark)));
    let g =
      '<svg role="img" aria-label="' +
      c.title +
      '" viewBox="0 0 ' +
      W +
      ' ' +
      H +
      '" xmlns="http://www.w3.org/2000/svg" class="scope">';
    g +=
      '<defs><linearGradient id="wash" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="' +
      mint +
      '" stop-opacity=".16"/><stop offset="1" stop-color="' +
      mint +
      '" stop-opacity=".01"/></linearGradient></defs>';
    for (const [a, b, col] of shades)
      if (b > a)
        g +=
          '<rect x="' +
          X(a) +
          '" y="' +
          top +
          '" width="' +
          (X(b) - X(a)) +
          '" height="' +
          (bot - top) +
          '" fill="' +
          col +
          '" opacity=".09"/>';
    for (let i = 0; i <= 4; i++) {
      const v = low + (i * (high - low)) / 4,
        yy = Y(v);
      g +=
        '<path d="M' +
        l +
        ' ' +
        yy +
        'H' +
        end +
        '" stroke="#263849"/><text x="' +
        (l - 8) +
        '" y="' +
        (yy + 4) +
        '" text-anchor="end">' +
        num(v, 4) +
        '</text>';
    }
    const cols = mobile ? 4 : 6;
    for (let i = 0; i <= cols; i++) {
      const v = x[0] + (i * (x[x.length - 1] - x[0])) / cols,
        xx = X(v);
      g +=
        '<path d="M' +
        xx +
        ' ' +
        top +
        'V' +
        bot +
        '" stroke="#263849"/><text y="' +
        (bot + 19) +
        '" x="' +
        xx +
        '" text-anchor="' +
        (i === cols ? 'end' : i === 0 ? 'start' : 'middle') +
        '">' +
        num(v, mobile ? 3 : 4) +
        (i === cols ? ' ' + c.xlabel : '') +
        '</text>';
    }
    g +=
      '<text x="' +
      (l - 8) +
      '" y="14" text-anchor="end">' +
      c.unit +
      '</text><polygon fill="url(#wash)" points="' +
      l +
      ',' +
      bot +
      ' ' +
      coords(y[0]) +
      ' ' +
      end +
      ',' +
      bot +
      '"/>';
    for (const a of y)
      g +=
        '<polyline points="' +
        coords(a) +
        '" fill="none" stroke="' +
        a.col +
        '" stroke-width="' +
        (a.dash ? 1.6 : 2.4) +
        '" stroke-dasharray="' +
        (a.dash || 'none') +
        '" stroke-linejoin="round"/>';
    const yy = Y(interp(c, 0, mark));
    g +=
      '<path d="M' +
      pos +
      ' ' +
      top +
      'V' +
      bot +
      '" stroke="' +
      grey +
      '" stroke-dasharray="3 4"/><circle cx="' +
      pos +
      '" cy="' +
      yy +
      '" r="4.4" fill="#0d1824" stroke="' +
      mint +
      '" stroke-width="2.5"/><text x="' +
      min(end - 44, max(l + 46, pos)) +
      '" y="14" style="fill:' +
      mint +
      '" text-anchor="middle">' +
      c.tag +
      '</text>';
    g +=
      '<g class="cursor" visibility="hidden"><path d="M0 ' +
      top +
      'V' +
      bot +
      '" stroke="white" opacity=".9"/></g></svg>';
    c.geom = { W, l, end };
    return g;
  }
  function interp(c, j, v) {
    const x = c.x,
      y = c.y[j].ys;
    if (v <= x[0]) return y[0];
    const idx = x.findIndex((w) => w >= v);
    if (idx < 0) return y[y.length - 1];
    return y[idx - 1] + ((v - x[idx - 1]) / (x[idx] - x[idx - 1])) * (y[idx] - y[idx - 1]);
  }
  function readout(c, v) {
    return (
      '<b>' +
      fmt(v) +
      ' ' +
      c.xlabel +
      '</b> ' +
      c.y
        .map(
          (a, j) =>
            '<span><i style="--series:' +
            a.col +
            '"></i>' +
            a.name +
            ' <b>' +
            fmt(interp(c, j, v)) +
            '</b></span>'
        )
        .join(' ')
    );
  }
  Object.assign(A, { chart, draw, readout });
})(globalThis.PEWCA);
