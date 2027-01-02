/* PE.LAB WCA 1.0 | pure kernels, no DOM. User units: V, A, kHz, µH, µF, nF, mΩ, mm².
   n = Np / Ns throughout. Resistive equivalent load updated at each requested working point. */
(function (root) {
  'use strict';
  const { PI, SQRT2, sqrt, hypot, sin, cos, min, max, abs } = Math;
  const TAU = 2 * PI;
  const positive = (x) => Number.isFinite(x) && x > 0;
  function requireValid(test, code) {
    if (!test) throw new RangeError(code);
  }

  // Target-output solution, unidirectional. Both ramp times scale by sqrt(Io / Iboundary)
  // in DCM because the triangular charge scales as time squared.
  function dc(kind, p) {
    const buck = kind === 'buck',
      boost = kind === 'boost',
      fly = kind === 'flyback';
    const { vin, vo, io, fs, l } = p;
    const n = fly ? p.np / p.ns : 1;
    const up = buck ? vin - vo : vin;
    const down = boost ? vo - vin : n * vo;
    requireValid(positive(up) && positive(down) && positive(io) && positive(fs) && positive(l), 'domain');
    const d0 = down / (up + down),
      q0 = up / (up + down);
    const outFactor = buck ? 1 : n * q0;
    const r0 = (1000 * up * d0) / (fs * l);
    const boundary = (outFactor * r0) / 2;
    const ratio = io / boundary;
    const mode = abs(ratio - 1) < 1e-10 ? 'BCM' : ratio < 1 ? 'DCM' : 'CCM';
    const active = min(1, sqrt(ratio)),
      d = d0 * active,
      q = q0 * active;
    const ripple = r0 * active,
      valley = max(0, io / outFactor - r0 / 2),
      pk = valley + ripple;
    const meanSq = (pk * pk + pk * valley + valley * valley) / 3;
    const r = {
      mode,
      duty: 100 * d,
      off: 100 * q,
      idle: 100 * (1 - active),
      onNs: (1e6 * d) / fs,
      boundary,
      ccm: io - boundary,
      ripple,
      valley,
      pk,
      rms: sqrt(meanSq * active),
      inAvg: (vo * io) / vin,
      swRms: sqrt(meanSq * d),
      recRms: n * sqrt(meanSq * q),
      recPk: n * pk,
      swV: buck ? vin : boost ? vo : vin + n * vo,
      recV: buck ? vin : boost ? vo : vo + vin / n,
      critL: (l * boundary) / io,
    };
    if (fly) {
      // µH / mm² = H / m²
      r.reflect = n * vo;
      r.dB = (1000 * l * ripple) / (p.np * p.ae);
      r.bPk = (1000 * l * pk) / (p.np * p.ae);
      r.demag = (1000 * q) / fs; // secondary energy transfer, no complete demagnetisation in CCM
    }
    if (buck) {
      // Positive capacitor charge equals the area above Iout, including idle time in DCM.
      const above = max(0, pk - io);
      r.vCap = (1e6 * active * above ** 2) / (2 * ripple * fs * p.c);
      r.vRipple = r.vCap + ripple * p.esr;
    }
    return r;
  }

  // Single-phase, full-wave output, large output capacitor. Fundamental of the
  // drive is 2√2/π × bridgeFactor × Vbus. k=Lm/Lr, x=(f/fr)².
  function tank(p) {
    const { lr, lm, cr, vo, power, n, vin, bridge } = p;
    const fr = 1e-3 / (TAU * sqrt(lr * 1e-6 * cr * 1e-9));
    const z0 = sqrt((1000 * lr) / cr),
      rac = (8 * (n * vo) ** 2) / (PI * PI * power);
    const k = lm / lr,
      Q = z0 / rac,
      b = bridge === 'hb' ? 0.5 : 1;
    const need = (n * vo) / (b * vin);
    // The zero of Im Zin solves A*x² + B*x - 1 = 0. Positive root, no cancellation.
    const A = (k * Q) ** 2,
      B = 1 + k - A;
    const fz = fr * sqrt(B >= 0 ? 2 / (hypot(B, 2 * sqrt(A)) + B) : (hypot(B, 2 * sqrt(A)) - B) / (2 * A));
    function gain(f) {
      const y = f / fr;
      return 1 / hypot(1 + (1 - 1 / (y * y)) / k, Q * (y - 1 / y));
    }
    function phase(f) {
      const y = f / fr,
        u = k * y,
        a = u * Q;
      return (Math.atan2(y - 1 / y + u / (1 + a * a), (u * a) / (1 + a * a)) * 180) / PI;
    }
    // Exactly one positive stationary point of inverse gain². Maximum gain on capacitive side.
    let lo = 0,
      hi = 1;
    for (let i = 0; i < 48; i++) {
      const x = (lo + hi) / 2;
      if (Q * Q * (x * x * x - x) + (2 * ((1 + 1 / k) * x - 1 / k)) / k > 0) hi = x;
      else lo = x;
    }
    const fp = fr * sqrt((lo + hi) / 2);
    return { fr, fz, fp, gain, phase, need, z0, rac, Q, k, b };
  }
  function llc(p) {
    const { fr, fz, fp, gain, phase, need, Q, rac, b } = tank(p);
    const { fmin, fmax, n, vo, lm, cr, vin } = p;
    const start = max(fmin, fz);
    const o = { fr, fz, fp, need, Q, rac, band: fmax - start, floorPhase: phase(fmin) };
    const eps = 1e-10;
    const lowerEdge = gain(fmin),
      upperEdge = gain(fmax);
    const capReach =
      fmin < fz &&
      need <= gain(max(fmin, min(fp, fz, fmax))) * (1 + eps) &&
      need >= min(lowerEdge, gain(min(fz, fmax))) * (1 - eps);
    if (fmax <= fz * (1 + eps)) return { ...o, mode: 'NO_BAND', capReach };
    const gMax = gain(start),
      gMin = upperEdge;
    o.gMax = gMax;
    o.gMin = gMin;
    o.vFloor = (n * vo) / (b * gMax);
    o.up = 100 * (gMax / need - 1);
    o.down = 100 * (1 - gMin / need);
    o.margin = min(o.up, o.down);
    if (o.up < -eps * 100) return { ...o, mode: 'LOW_GAIN', capReach };
    if (o.down < -eps * 100) return { ...o, mode: 'HIGH_GAIN', capReach };
    // Only the decreasing, inductive branch is a candidate for nominal regulation.
    let lo = start,
      hi = fmax;
    for (let i = 0; i < 50; i++) {
      const mid = (lo + hi) / 2;
      if (gain(mid) > need) lo = mid;
      else hi = mid;
    }
    const f = (lo + hi) / 2,
      phi = phase(f);
    if (phi <= 1e-7) return { ...o, mode: 'EDGE', capReach };
    const vr = ((2 * SQRT2) / PI) * n * vo;
    const ir = hypot(vr / rac, (vr * 1000) / (TAU * f * lm));
    const ac = (SQRT2 * ir * 1e6) / (TAU * f * cr);
    // Conventional single-ended HB, series capacitor blocks Vbus/2 DC. FB is unbiased.
    return {
      ...o,
      mode: 'IND',
      capReach,
      f,
      phi,
      headHz: min(f - fmin, fmax - f),
      ir,
      crAC: ac,
      crPk: ac + (b === 0.5 ? vin / 2 : 0),
      err: abs(gain(f) / need - 1),
    };
  }

  // Pout is DC bus load in independent mode. In cascade it is delivered LLC power.
  function bus(p) {
    const pow = p.power / ((p.etaL ?? 100) / 100),
      pin = pow / (p.eta / 100);
    const cap = p.cb * 1e-6,
      a = pow / (TAU * p.line * cap),
      v2 = p.bus ** 2;
    const head2 = v2 - p.ac ** 2 - hypot(p.ac ** 2, a);
    const ok = v2 > a,
      low = ok ? sqrt(v2 - a) : 0,
      high = sqrt(v2 + a);
    const t = ok ? max(0, (1000 * cap * (low ** 2 - p.cut ** 2)) / (2 * pow)) : 0;
    // Minimum of Vbus² - vline² over a full rectified period, even between samples.
    const theta = (PI - Math.atan2(a, p.ac ** 2)) / 2;
    const headroom = ok ? head2 / (sqrt(v2 - a * sin(2 * theta)) + SQRT2 * p.ac * sin(theta)) : null;
    return { pow, pin, a, v2, low, high, hold: t, head2, headroom, theta, ok };
  }
  function linePoint(p, s, theta) {
    const v = theta === PI ? 0 : SQRT2 * p.ac * max(0, sin(theta)),
      i = (v * s.pin) / (p.ac * p.ac);
    const vb = sqrt(s.v2 - s.a * sin(2 * theta));
    const d0 = 1 - v / vb,
      r0 = (1000 * v * d0) / (p.l * p.fs);
    const ratio = r0 > 0 ? min(1, sqrt((2 * i) / r0)) : 1;
    const r = r0 * ratio,
      bottom = max(0, i - r0 / 2),
      pk = bottom + r;
    return { v, i, vb, d: d0 * ratio, q: (v / vb) * ratio, pk, bottom, r, light: ratio < 1 - 1e-9 };
  }
  function pfc(p, step = 1, graph = false) {
    const s = bus(p);
    const r = { pow: s.pow, pin: s.pin, iLine: s.pin / p.ac };
    if (!s.ok) return { ...r, mode: 'DEPLETED' };
    Object.assign(r, {
      low: s.low,
      high: s.high,
      busPP: s.high - s.low,
      hold: s.hold,
      headroom: s.headroom,
      headDeg: (s.theta * 180) / PI,
      cutMargin: s.low - p.cut,
    });
    if (s.head2 <= 0) return { ...r, mode: 'NO_BOOST' };
    return { ...r, ...scanHalf(p, s, step, graph) };
  }
  function scanHalf(p, s, step, graph = false) {
    let pk = 0,
      pkDeg = 0,
      ripple = 0,
      rippleDeg = 0,
      light = 0,
      onSq = 0,
      offSq = 0;
    const data = [],
      count = Math.round(180 / step);
    for (let j = 0; j <= count; j++) {
      const deg = (180 * j) / count;
      const a = linePoint(p, s, j === count ? PI : (deg * PI) / 180);
      if (a.pk > pk) {
        pk = a.pk;
        pkDeg = deg;
      }
      if (a.r > ripple) {
        ripple = a.r;
        rippleDeg = deg;
      }
      if (a.light && j > 0 && j < count) light++;
      const m = (a.pk * a.pk + a.bottom * a.pk + a.bottom * a.bottom) / 3;
      const w = j === 0 || j === count ? 0.5 : 1;
      onSq += w * m * a.d;
      offSq += w * m * a.q;
      if (graph) data.push({ deg, ...a });
    }
    onSq /= count;
    offSq /= count;
    const tt = p.pfcType === 'tt';
    // TT: high frequency devices interchange roles every half cycle. Slow devices
    // conduct a complete half cycle each. Bridge boost: one shared active switch.
    return {
      mode: light ? 'MIXED' : 'CCM',
      pk,
      pkDeg,
      ripple,
      rippleDeg,
      lightPct: (100 * light) / (count - 1),
      rms: sqrt(onSq + offSq),
      swRms: sqrt(tt ? (onSq + offSq) / 2 : onSq),
      otherRms: sqrt(tt ? (onSq + offSq) / 2 : offSq),
      lineDevice: sqrt((onSq + offSq) / 2),
      ...(graph ? { data } : {}),
    };
  }
  root.PEWCA = { dc, tank, llc, bus, pfc, linePoint, scanHalf, requireValid };
})(globalThis);
