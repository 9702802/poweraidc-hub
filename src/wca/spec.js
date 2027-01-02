/* The same schema drives data entry, validation, report units and strict project import. */
(function (A) {
  'use strict';
  const fields = {};
  const field = (key, abbr, zh, en, unit, lo = 0.0001, hi = 1e6, integer = false) => {
    fields[key] = { key, abbr, zh, en, unit, lo, hi, integer };
  };
  field('vin', 'Vin', '輸入電壓', 'Input', 'V', 0.01, 1e4);
  field('vo', 'Vo', '輸出電壓絕對值', 'Output magnitude', 'V', 0.01, 1e4);
  field('io', 'Io', '輸出電流', 'Load', 'A', 0.00001, 1e5);
  field('fs', 'fs', '開關頻率', 'Switching frequency', 'kHz', 0.1, 1e4);
  field('l', 'L', '電感', 'Inductance', 'µH', 0.001, 1e6);
  field('c', 'Co', '有效輸出電容', 'Effective capacitance', 'µF', 0.001, 1e7);
  field('esr', 'ESR', '串聯電阻', 'Output ESR', 'mΩ', 0, 1e5);
  field('np', 'Np', '一次側匝數', 'Primary turns', '', 1, 1e4, true);
  field('ns', 'Ns', '二次側匝數', 'Secondary turns', '', 1, 1e4, true);
  field('ae', 'Ae', '磁芯有效截面積', 'Core area', 'mm²', 0.01, 1e5);
  field('lr', 'Lr', '諧振電感', 'Resonant inductance', 'µH', 0.01, 1e5);
  field('lm', 'Lm', '激磁電感', 'Magnetizing inductance', 'µH', 0.01, 1e6);
  field('cr', 'Cr', '諧振電容', 'Resonant capacitance', 'nF', 0.01, 1e6);
  field('n', 'Np/Ns', '一次側／有效二次側', 'Turns ratio', '', 0.01, 500);
  field('power', 'Po', '輸出功率', 'Output power', 'W', 0.1, 1e6);
  field('fmin', 'f min', '控制器頻率下限', 'Min frequency', 'kHz', 0.1, 1e4);
  field('fmax', 'f max', '控制器頻率上限', 'Max frequency', 'kHz', 0.1, 1e4);
  field('ac', 'Vac', '交流有效值', 'AC input', 'V RMS', 1, 3000);
  field('bus', 'Vbus', '母線設定值', 'Bus target', 'V', 1, 1e4);
  field('line', 'f line', '電網頻率', 'Grid frequency', 'Hz', 10, 1000);
  field('cb', 'Cbus', '有效母線電容', 'DC link capacitance', 'µF', 0.1, 1e7);
  field('eta', 'η PFC', '前級效率假設', 'PFC efficiency', '%', 1, 100);
  field('etaL', 'η LLC', '後級效率假設', 'LLC efficiency', '%', 1, 100);
  field('cut', 'Vcut', '保持終止電壓', 'Hold-up cutoff', 'V', 0.1, 1e4);
  field('pkLim', 'Ipk max', '峰值電流上限', 'Max peak current', 'A');
  field('vLim', 'Vsw max', '開關電壓上限', 'Max switch voltage', 'V');
  field('tonLim', 'ton min', '最小導通時間要求', 'Minimum on-time', 'ns', 0);
  field('rLim', 'ΔVo max', '漣波上限', 'Ripple ceiling', 'mV');
  field('bLim', 'B max', '峰值磁通密度上限', 'Max flux density', 'mT');
  field('crLim', 'Vcr max', '電容絕對峰值上限', 'Capacitor peak limit', 'V');
  field('irLim', 'Ir max', '槽路有效值上限', 'Tank RMS limit', 'A');
  field('holdLim', 't min', '保持時間要求', 'Hold-up target', 'ms', 0);
  field('busLim', 'Vdc max', '母線峰值上限', 'Max bus voltage', 'V');
  const tank = { vo: [48, 48, 48], lr: [18, 20, 22], lm: [85, 100, 115], cr: [47.5, 50, 52.5] };
  const lf = {
    ac: [180, 230, 264],
    line: [47, 50, 63],
    bus: [396, 400, 404],
    l: [176, 220, 264],
    fs: [95, 100, 105],
    cb: [1200, 1500, 1800],
  };
  const lv = { n: 8, fmin: 90, fmax: 270, crLim: 400, irLim: 15 };
  const pv = { eta: 97, cut: 320, holdLim: 10, pkLim: 32, busLim: 440 };
  const power = [300, 1500, 3000];
  const config = {
    buck: {
      name: 'Buck',
      zh: '降壓型',
      en: 'Step-down',
      ranges: {
        vin: [9, 12, 16],
        vo: [5, 5, 5],
        io: [0.4, 1, 3],
        fs: [450, 500, 550],
        l: [8, 10, 12],
        c: [35.2, 44, 52.8],
        esr: [8, 10, 12],
      },
      fixed: { pkLim: 4, vLim: 20, tonLim: 100, rLim: 20 },
    },
    boost: {
      name: 'Boost',
      zh: '升壓型',
      en: 'Step-up',
      ranges: { vin: [9, 12, 16], vo: [24, 24, 24], io: [0.1, 1, 2], fs: [360, 400, 440], l: [12, 15, 18] },
      fixed: { pkLim: 6, vLim: 30, tonLim: 100 },
    },
    inv: {
      name: 'Buck-Boost',
      zh: '反相升降壓',
      en: 'Inverting only',
      ranges: {
        vin: [8, 12, 18],
        vo: [12, 12, 12],
        io: [0.1, 1, 2],
        fs: [270, 300, 330],
        l: [17.6, 22, 26.4],
      },
      fixed: { pkLim: 6, vLim: 35, tonLim: 100 },
    },
    flyback: {
      name: 'Flyback',
      zh: '反馳式',
      en: 'Isolated',
      ranges: {
        vin: [90, 160, 375],
        vo: [12, 12, 12],
        io: [0.25, 2, 4],
        fs: [90, 100, 110],
        l: [320, 400, 480],
      },
      fixed: { np: 50, ns: 6, ae: 85, pkLim: 2.5, vLim: 550, tonLim: 150, bLim: 260 },
    },
    llc: {
      name: 'LLC',
      zh: '諧振轉換器',
      en: 'Resonant tank',
      ranges: { vin: [360, 400, 420], power, ...tank },
      fixed: lv,
    },
    pfc: {
      name: 'PFC',
      zh: '功率因數校正',
      en: 'Power factor correction',
      ranges: { power, ...lf },
      fixed: pv,
    },
    chain: {
      name: 'PFC → LLC',
      zh: '兩級聯合分析',
      en: 'Two-stage analysis',
      ranges: { power, ...lf, ...tank },
      fixed: { ...pv, etaL: 96, ...lv },
    },
  };
  const hasL = (k) => ['llc', 'chain'].includes(k),
    hasP = (k) => ['pfc', 'chain'].includes(k);
  function defaults(k = 'chain') {
    const spec = config[k];
    return JSON.parse(
      JSON.stringify({
        kind: k,
        grid: 'std',
        ranges: spec.ranges,
        fixed: spec.fixed,
        ...(hasL(k) ? { bridge: 'fb' } : {}),
        ...(hasP(k) ? { pfcType: 'bridge' } : {}),
      })
    );
  }
  function checked(s) {
    const same = (a, b) =>
      a &&
      typeof a === 'object' &&
      !Array.isArray(a) &&
      Object.keys(a).sort().join('|') === Object.keys(b).sort().join('|') &&
      Object.keys(b).every((k) => Object.hasOwn(a, k));
    if (!s || typeof s.kind !== 'string' || !Object.hasOwn(config, s.kind)) return ['format'];
    const d = defaults(s.kind);
    if (
      !same(s, d) ||
      !same(s.ranges, d.ranges) ||
      !same(s.fixed, d.fixed) ||
      !['std', 'fast', 'fine'].includes(s.grid) ||
      (hasP(s.kind) && !['bridge', 'tt'].includes(s.pfcType)) ||
      (hasL(s.kind) && !['fb', 'hb'].includes(s.bridge))
    )
      return ['format'];
    const bad = (key, x) =>
      !Number.isFinite(x) ||
      x < fields[key].lo ||
      x > fields[key].hi ||
      (fields[key].integer && !Number.isInteger(x));
    for (const [key, arr] of Object.entries(s.ranges)) {
      if (!Array.isArray(arr) || arr.length !== 3 || [0, 1, 2].some((i) => bad(key, arr[i])))
        return ['number', key];
      if (arr[0] > arr[1] || arr[1] > arr[2]) return ['order', key];
    }
    for (const [key, x] of Object.entries(s.fixed)) if (bad(key, x)) return ['number', key];
    const { vin, vo, line, fs } = s.ranges;
    if (s.kind === 'buck' && vin[0] <= vo[2]) return ['stepDown', 'vin'];
    if (s.kind === 'boost' && vin[2] >= vo[0]) return ['stepUp', 'vin'];
    if (hasL(s.kind) && s.fixed.fmin >= s.fixed.fmax) return ['freq', 'fmin'];
    if (hasP(s.kind) && fs[0] * 1000 < line[2] * 20) return ['slow', 'fs'];
    return null;
  }
  function nominal(s) {
    return {
      ...Object.fromEntries(Object.entries(s.ranges).map(([k, a]) => [k, a[1]])),
      ...s.fixed,
      ...(s.bridge ? { bridge: s.bridge } : {}),
      ...(s.pfcType ? { pfcType: s.pfcType } : {}),
    };
  }
  // Canonical, versioned input packet only. Never hydrate arbitrary properties or stored outputs.
  function pack(s) {
    if (checked(s)) throw Error('invalid');
    return JSON.stringify({ format: 'PE.LAB-WCA/1', design: s });
  }
  function unpack(raw) {
    if (typeof raw !== 'string' || raw.length > 12000) throw Error('invalid');
    const v = JSON.parse(raw);
    if (v?.format !== 'PE.LAB-WCA/1' || checked(v.design)) throw Error('invalid');
    return v.design;
  }
  Object.assign(A, { fields, config, defaults, hasL, hasP, checked, nominal, pack, unpack });
})(globalThis.PEWCA);
