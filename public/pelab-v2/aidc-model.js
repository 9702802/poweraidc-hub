/* PE.LAB AIDC Explorer | illustrative, steady-state DC power balance.
   Coefficients are editable examples. No vendor efficiency curve is assumed.
   Source on energy balance: Analog Devices LTC3643, "C_CAP Size Selection
   for System Backup Power Applications", p. 20
   https://www.analog.com/media/en/technical-documentation/data-sheets/ltc3643.pdf#page=20
   Distribution context: https://developer.nvidia.com/blog/building-the-800-vdc-ecosystem-for-efficient-scalable-ai-factories/
*/
(function (root, factory) {
  'use strict';
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.PEAIDC = factory();
})(typeof window === 'undefined' ? globalThis : window, function () {
  'use strict';

  const railOptions = Object.freeze([48, 50, 51, 54]);
  const defaults = Object.freeze({
    path: 'high', railV: 48, loadKW: 10, coreV: 0.8, loopMOhm: 10,
    hvPct: 98, ibcPct: 96, vrPct: 90, directPct: 87, bypassPct: 97
  });
  const capacityDefaults = Object.freeze({ demandKW: 10, moduleKW: 3, deratePct: 10, spares: 1 });
  const holdDefaults = Object.freeze({
    powerKW: 10, timeMs: 10, startV: 48, endV: 42, etaPct: 95, deratePct: 20
  });

  function options(base, user) {
    if (user === undefined) return base;
    if (!user || typeof user !== 'object' || Array.isArray(user)) {
      throw new RangeError('請輸入一組數值參數。');
    }
    return { ...base, ...user };
  }

  function positive(value, label) {
    if (!Number.isFinite(value) || value <= 0) {
      throw new RangeError(label + ' 必須是大於零的有限數值。');
    }
  }

  function efficiency(value, label) {
    if (!Number.isFinite(value) || value <= 0 || value > 100) {
      throw new RangeError(label + ' 效率必須大於 0% 且不超過 100%。');
    }
  }

  function finiteResults(numbers) {
    if (!numbers.every(Number.isFinite)) throw new RangeError('數值超出計算範圍，請檢查單位。');
  }

  // GPU core rails are aggregated at the same voltage. Their summed current
  // is not the rating of an individual GPU, connector or converter.
  // Only the high-voltage feed has I²R loss. Nominal V is held at its load end.
  function solve(inputs) {
    const p = options(defaults, inputs);
    const { path, railV, loadKW, coreV, loopMOhm } = p;
    if (!railOptions.includes(railV)) throw new RangeError('中間母線選項為 ' + railOptions.join('、') + ' V。');
    if (!['high', 'direct', 'dc', 'bypass'].includes(path)) throw new RangeError('未知的供電架構。');
    positive(loadKW, '核心負載 (kW)');
    positive(coreV, '核心電壓 (V)');
    if (coreV >= 12) throw new RangeError('核心電壓須低於 12 V。');
    if (!Number.isFinite(loopMOhm) || loopMOhm < 0) {
      throw new RangeError('配電往返總電阻 (mΩ) 須為非負有限數值。');
    }
    const busV = path === 'dc' ? 400 : 800;
    const plan = path === 'bypass'
      ? [['bypass', busV, 12, p.bypassPct]]
      : [['hv', busV, railV, p.hvPct]];
    if (path === 'direct') plan.push(['direct', railV, coreV, p.directPct]);
    else {
      if (path !== 'bypass') plan.push(['ibc', railV, 12, p.ibcPct]);
      plan.push(['vr', 12, coreV, p.vrPct]);
    }

    const stages = [];
    let nextKW = loadKW;
    let conversionW = 0;
    for (let i = plan.length - 1; i >= 0; i--) {
      const [id, vin, vout, etaPct] = plan[i];
      efficiency(etaPct, vin + ' → ' + vout + ' V');
      const poutKW = nextKW;
      const pinKW = poutKW / (etaPct / 100);
      const lossW = (pinKW - poutKW) * 1000;
      const inA = pinKW * 1000 / vin;
      const outA = poutKW * 1000 / vout;
      finiteResults([pinKW, lossW, inA, outA]);
      stages.unshift({ id, vin, vout, etaPct, pinKW, poutKW, lossW, inA, outA });
      conversionW += lossW;
      nextKW = pinKW;
    }
    const lineA = stages[0].inA;
    const dropV = lineA * (loopMOhm / 1000);
    const sourceV = busV + dropV;
    const wireW = lineA * dropV;
    const lossW = wireW + conversionW;
    const sourceKW = nextKW + wireW / 1000;
    const efficiencyPct = (loadKW / sourceKW) * 100;
    finiteResults([sourceV, wireW, lossW, sourceKW, efficiencyPct]);
    return {
      path, loadKW, coreV, busV, sourceV, lineA, dropV, wireW,
      conversionW, lossW, sourceKW, efficiencyPct, stages
    };
  }

  // A single equivalent ideal capacitor supplies a constant-power load through
  // a fixed-efficiency discharge path. No ESR, ripple, UVLO delay or aging
  // dynamics. deratePct is the unavailable fraction of nominal capacitance.
  // storedJ is the required energy swing, not all energy present at startV.
  function hold(inputs) {
    const { powerKW, timeMs, startV, endV, etaPct, deratePct } = options(holdDefaults, inputs);
    positive(powerKW, '負載功率 (kW)');
    positive(timeMs, '維持時間 (ms)');
    positive(startV, '起始電壓 (V)');
    positive(endV, '截止電壓 (V)');
    if (startV <= endV) throw new RangeError('起始電壓須高於截止電壓。');
    efficiency(etaPct, '放電路徑');
    if (!Number.isFinite(deratePct) || deratePct < 0 || deratePct >= 100) {
      throw new RangeError('容量折減率須介於 0%（含）與 100%（不含）之間。');
    }
    const loadJ = powerKW * timeMs; // kW · ms = J
    const storedJ = loadJ / (etaPct / 100);
    const effectiveF = 2 * storedJ / ((startV - endV) * (startV + endV));
    const nominalF = effectiveF / (1 - deratePct / 100);
    const nominalUF = nominalF * 1e6;
    const capW = powerKW * 1000 / (etaPct / 100);
    const startA = capW / startV;
    const endA = capW / endV;
    finiteResults([loadJ, storedJ, effectiveF, nominalF, nominalUF, startA, endA]);
    if (!(effectiveF > 0)) throw new RangeError('數值超出計算範圍，請檢查單位。');
    return { loadJ, storedJ, effectiveF, nominalF, nominalUF, startA, endA };
  }

  // One DC output rail, identical modules, all installed modules share load.
  // No hot-swap dynamics, current-sharing error, or common fault modelling.
  function capacity(inputs) {
    const { demandKW, moduleKW, deratePct, spares } = options(capacityDefaults, inputs);
    positive(demandKW, '所需輸出功率 (kW)');
    positive(moduleKW, '單顆額定輸出功率 (kW)');
    if (!Number.isFinite(deratePct) || deratePct < 0 || deratePct >= 100) {
      throw new RangeError('模組降額率須介於 0%（含）與 100%（不含）之間。');
    }
    if (![0, 1, 2].includes(spares)) throw new RangeError('冗餘顆數須為 0、1 或 2。');
    const usableKW = moduleKW * (1 - deratePct / 100);
    const ratio = demandKW / usableKW;
    // Avoid adding a module for floating-point roundoff at an exact multiple.
    const rounded = Math.round(ratio);
    const eps = 8 * Number.EPSILON;
    const required = rounded > 0 && Math.abs(ratio - rounded) <= eps * ratio
      ? rounded : Math.ceil(ratio);
    const installed = required + spares;
    if (!(required >= 1) || !Number.isSafeInteger(installed)) {
      throw new RangeError('模組數超出計算範圍，請檢查單位。');
    }
    const normalPct = Math.min(100, ratio / installed * 100);
    const contingencyPct = Math.min(100, ratio / required * 100);
    const remaining = required * usableKW - demandKW;
    const marginKW = Math.abs(remaining) <= eps * demandKW ? 0 : remaining;
    finiteResults([usableKW, normalPct, contingencyPct, marginKW]);
    return { usableKW, required, installed, normalPct, contingencyPct, marginKW };
  }
  return Object.freeze({ railOptions, defaults, holdDefaults, capacityDefaults, solve, hold, capacity });
});
