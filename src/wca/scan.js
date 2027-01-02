/* Bounded deterministic search. Summaries retain both extrema, their full witnesses
   and the count of applicable samples. No cross-product of unrelated load powers. */
(function (A) {
  'use strict';
  const { min, max, sqrt } = Math;
  const uniq = (a) => [...new Set(a)].sort((a, b) => a - b);
  const steps = { fast: 2, std: 1, fine: 0.25 };
  function* grid(s, keys, base) {
    const mid = keys.map((k) => s.ranges[k][1]);
    const axes = keys.map((k) => {
      const [a, b, c] = s.ranges[k];
      return uniq(s.grid === 'fast' ? [a, c] : [a, b, c]);
    });
    const count = axes.reduce((m, a) => m * a.length, 1);
    const row = (xs) => ({ ...base, ...Object.fromEntries(keys.map((k, i) => [k, xs[i]])) });
    for (let j = 0; j < count; j++) {
      let n = j;
      yield row(
        axes.map((a) => {
          const v = a[n % a.length];
          n = Math.floor(n / a.length);
          return v;
        })
      );
    }
    if (s.grid === 'fast' && axes.some((a, i) => !a.includes(mid[i]))) yield row(mid);
    // Extra one-dimensional scans through the nominal point. They are NOT a proof of global optimality.
    if (s.grid === 'fine')
      for (const [i, k] of keys.entries()) {
        const [a, , b] = s.ranges[k];
        if (a === b) continue;
        for (let j = 1; j < 16; j++) {
          const x = a + ((b - a) * j) / 16;
          if (!axes[i].includes(x)) yield { ...row(mid), [k]: x };
        }
      }
  }
  const dcMetrics = [
    'pk',
    'ccm',
    'ripple',
    'boundary',
    'valley',
    'critL',
    'onNs',
    'duty',
    'off',
    'idle',
    'rms',
    'inAvg',
    'swV',
    'swRms',
    'recV',
    'recPk',
    'recRms',
  ];
  const pMetrics = [
    'pk',
    'hold',
    'low',
    'high',
    'busPP',
    'headroom',
    'cutMargin',
    'iLine',
    'ripple',
    'rms',
    'swRms',
    'otherRms',
    'lineDevice',
    'lightPct',
    'pow',
    'pin',
  ];
  const lMetrics = [
    'margin',
    'f',
    'phi',
    'crPk',
    'ir',
    'up',
    'down',
    'need',
    'gMax',
    'gMin',
    'fr',
    'fz',
    'band',
    'floorPhase',
    'crAC',
    'Q',
    'rac',
    'headHz',
    'vFloor',
  ];
  function metricKeys(kind) {
    return kind === 'pfc'
      ? pMetrics
      : kind === 'llc'
        ? lMetrics
        : [
            ...dcMetrics,
            ...(kind === 'buck'
              ? ['vRipple', 'vCap']
              : kind === 'flyback'
                ? ['bPk', 'dB', 'reflect', 'demag']
                : []),
          ];
  }
  const rules = {
    linkedHold: ['min', 'holdLim'],
    pk: ['max', 'pkLim'],
    swV: ['max', 'vLim'],
    onNs: ['min', 'tonLim'],
    vRipple: ['max', 'rLim'],
    bPk: ['max', 'bLim'],
    hold: ['min', 'holdLim'],
    high: ['max', 'busLim'],
    ir: ['max', 'irLim'],
    crPk: ['max', 'crLim'],
    margin: ['min', 0],
    ccm: ['min', 0],
    headroom: ['min', 0],
    cutMargin: ['min', 0],
    band: ['min', 0],
  };
  const lowKeys = new Set(['valley', 'low', 'phi', 'headHz', 'floorPhase', 'up', 'down', 'gMax', 'off']);
  function bucket(kind) {
    return {
      kind,
      count: 0,
      stats: {},
      modes: {},
      samples: {},
      keys: metricKeys(kind),
      fail: 0,
      capReach: 0,
    };
  }
  function add(g, p, r, source) {
    const w = { p, r, source };
    g.count++;
    const mode = r.mode;
    g.modes[mode] = (g.modes[mode] || 0) + 1;
    if (!g.samples[mode]) g.samples[mode] = w;
    if (r.capReach) g.capReach++;
    if ((g.kind === 'llc' && mode !== 'IND') || ['NO_BOOST', 'DEPLETED'].includes(mode)) g.fail++;
    for (const k of g.keys) {
      const v = r[k];
      if (v === undefined || v === null) continue;
      if (!Number.isFinite(v)) throw Error('numeric');
      const rule = rules[k],
        dir = rule?.[0] ?? (lowKeys.has(k) ? 'min' : 'max');
      const limit = rule ? (typeof rule[1] === 'number' ? rule[1] : p[rule[1]]) : null;
      const st = (g.stats[k] ??= { min: v, max: v, lo: w, hi: w, count: 0, dir, limit, bad: 0 });
      st.count++;
      if (v < st.min) {
        st.min = v;
        st.lo = w;
      }
      if (v > st.max) {
        st.max = v;
        st.hi = w;
      }
      if (limit != null && (dir === 'min' ? v < limit : v > limit)) st.bad++;
    }
  }
  function solve(kind, p, step = 1) {
    return kind === 'llc' ? A.llc(p) : kind === 'pfc' ? A.pfc(p, step) : A.dc(kind, p);
  }
  function scan(s) {
    const errors = A.checked(s);
    if (errors) throw Error(errors.join(':'));
    const k = s.kind,
      step = steps[s.grid],
      nom = A.nominal(s);
    const groups = {},
      sens = [],
      base = {
        ...s.fixed,
        ...(s.bridge ? { bridge: s.bridge } : {}),
        ...(s.pfcType ? { pfcType: s.pfcType } : {}),
      };
    const lineKeys = ['power', 'ac', 'line', 'bus', 'l', 'fs', 'cb'],
      tankKeys = ['vo', 'lr', 'lm', 'cr'];
    const chain = k === 'chain',
      hasP = A.hasP(k),
      hasL = A.hasL(k);
    const primary = (groups.main = bucket(hasP ? 'pfc' : k));
    const envelope = new Map();
    const axes = hasP ? lineKeys : Object.keys(s.ranges);
    let points = 0;
    function evalPrimary(p) {
      const r = solve(primary.kind, p, step);
      add(primary, p, r);
      if (hasP && r.pk !== undefined) points += Math.round(180 / step) + 1;
      if (!chain || r.pk === undefined) return;
      // The bus envelope depends on load, Vbus, Cbus and line frequency. Do not
      // mix a low-load tank case with a high-load ripple. Keep the PFC witness.
      const m = envelope.get(p.power) ?? { lo: Infinity, hi: -Infinity };
      if (r.low < m.lo) {
        m.lo = r.low;
        m.low = { p, r, phase: 45 };
      }
      if (r.high > m.hi) {
        m.hi = r.high;
        m.high = { p, r, phase: 135 };
      }
      envelope.set(p.power, m);
    }
    for (const p of grid(s, axes, base)) {
      evalPrimary(p);
      // Exact interior candidates: ΔI and CCM threshold of boost vs Vin, buck ΔI vs Vo.
      if (k === 'boost' && p.vin === s.ranges.vin[0]) {
        for (const v of [p.vo / 2, (2 * p.vo) / 3])
          if (v > s.ranges.vin[0] && v < s.ranges.vin[2] && (!s.ranges.vin.includes(v) || s.grid === 'fast'))
            evalPrimary({ ...p, vin: v });
      }
      if (
        k === 'buck' &&
        p.vo === s.ranges.vo[0] &&
        p.vin / 2 > s.ranges.vo[0] &&
        p.vin / 2 < s.ranges.vo[2] &&
        (!s.ranges.vo.includes(p.vin / 2) || s.grid === 'fast')
      )
        evalPrimary({ ...p, vo: p.vin / 2 });
      // Critical current of the other three peaks at D0 = 0.5 when Vo is a range.
      // Without this point an adjustable output can report CCM while it enters DCM.
      if (k !== 'buck' && !hasP && !hasL && p.vo === s.ranges.vo[0]) {
        const v = k === 'boost' ? 2 * p.vin : k === 'inv' ? p.vin : (p.vin * p.ns) / p.np;
        if (v > s.ranges.vo[0] && v < s.ranges.vo[2] && (!s.ranges.vo.includes(v) || s.grid === 'fast'))
          evalPrimary({ ...p, vo: v });
      }
    }
    if (chain) {
      groups.tank = bucket('llc');
      groups.outage = bucket('llc');
      groups.tank.keys = [...groups.tank.keys, 'linkedHold'];
      for (const [power, m] of envelope) {
        const normal = [
          [m.lo, m.low],
          [m.hi, m.high],
        ];
        // The central voltage is an actual in-cycle point of the low witness.
        if (s.grid !== 'fast') normal.push([m.low.p.bus, { ...m.low, phase: 0 }]);
        if (s.grid === 'fine')
          for (const phase of [11.25, 22.5, 33.75, 101.25, 112.5, 123.75]) {
            const b = A.bus(m.low.p);
            normal.push([sqrt(b.v2 - b.a * Math.sin((phase * Math.PI) / 90)), { ...m.low, phase }]);
          }
        for (const t of grid(s, tankKeys, { ...base, power })) {
          for (const [vin, src] of normal) {
            const p = { ...t, vin },
              op = A.llc(p);
            // At fixed output power gain demand increases monotonically during dropout.
            // Evaluate energy to the first gain limit OR the user cutoff, from the lowest
            // steady trough for this load. No inference about transient control or ZVS.
            if (src === m.low) {
              const end = max(s.fixed.cut, op.vFloor ?? vin);
              op.linkedHold =
                op.mode === 'IND'
                  ? max(0, (m.low.p.cb * 0.001 * (vin * vin - end * end)) / (2 * m.low.r.pow))
                  : 0;
            }
            add(groups.tank, p, op, src);
          }
          if (m.lo > s.fixed.cut) {
            const p = { ...t, vin: s.fixed.cut };
            add(groups.outage, p, A.llc(p), { ...m.low, phase: null });
          }
        }
      }
    }
    // OAT screening only. For a cascade the comparison point is the bus trough for
    // each run. Infeasible cases stay visible instead of acquiring a fake zero.
    const score = (p) => {
      if (chain) {
        const b = A.bus(p);
        if (!b.ok || b.head2 <= 0) return null;
        return A.llc({ ...p, vin: b.low }).margin ?? null;
      }
      const r = solve(k, p, step);
      return hasL ? (r.margin ?? null) : (r.pk ?? null);
    };
    const center = score(nom);
    for (const [key, [a, , b]] of Object.entries(s.ranges)) {
      if (a === b) continue;
      const low = score({ ...nom, [key]: a }),
        high = score({ ...nom, [key]: b });
      const size = [low, center, high].every(Number.isFinite)
        ? max(Math.abs(low - center), Math.abs(high - center))
        : null;
      sens.push({ key, low, high, size });
    }
    sens.sort((a, b) => (b.size ?? -1) - (a.size ?? -1));
    return {
      groups,
      nom,
      step,
      points,
      center,
      sens,
      scoreKey: hasL ? 'margin' : 'pk',
      total: Object.values(groups).reduce((n, g) => n + g.count, 0),
    };
  }
  Object.assign(A, { steps, grid, metricKeys, solve, scan });
})(globalThis.PEWCA);
