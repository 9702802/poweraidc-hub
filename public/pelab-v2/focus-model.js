/* PE.LAB | Seven independent, illustrative energy and capacity balances.
   Units in field names. Percentages are in percent, not fractions.
   Inputs describe a design exercise, not ratings of any specific product. */
(function (root, factory) {
  'use strict';
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.PEFocus = factory();
})(typeof window === 'undefined' ? globalThis : window, function () {
  'use strict';
  const defaults = Object.freeze({
    droop: Object.freeze({noLoadV: 50, fullLoadV: 49.5, loadPct: 80, ratedA: 100}),
    route: Object.freeze({railV: 50, demandKW: 3, loopMOhm: 0.2, etaPct: 97}),
    shelf: Object.freeze({unitKW: 5, count: 6, inputLimitKW: 30, etaPct: 97, failed: 1, demandKW: 24}),
    buffer: Object.freeze({baseKW: 50, peakKW: 100, pulseMs: 100, periodMs: 500,
      sourceKW: 65, chargePct: 95, dischargePct: 95, usableWh: 5}),
    vpd: Object.freeze({aUOhm: 30, bUOhm: 12, currentA: 1000, coreV: 0.8, phases: 12, phaseRatedA: 100}),
    pdb: Object.freeze({upstreamKW: 40, boardKW: 35, hotSwapKW: 38, etaPct: 96,
      unitKW: 5, count: 8, demandKW: 30}),
    plant: Object.freeze({liquidKW: 90, racks: 10, cduKW: 500, count: 3, failed: 1, flowLpm: 140})
  });
  function check(ok, msg) {
    if (!ok) throw new RangeError(msg);
  }
  function read(base, input) {
    if (input === undefined) return base;
    check(input !== null && typeof input === 'object' && !Array.isArray(input),
      '請提供一組參數 / Enter a parameter set.');
    const p = {...base, ...input};
    for (const k of Object.keys(base)) {
      check(Number.isFinite(p[k]) && p[k] >= 0, k + ' 須為非負數 / Must be finite and nonnegative.');
    }
    return p;
  }
  function positive(value, key) {
    check(value > 0, key + ' 須大於零 / Must be positive.');
  }
  function ratio(value, key) {
    check(value > 0 && value <= 100, key + ' 須大於 0 且不超過 100% / Must be in (0, 100]%.');
    return value / 100;
  }
  function units(n, key, min = 0) {
    check(Number.isSafeInteger(n) && n >= min, key + ' 須為整數 / Integer ≥ ' + min);
  }
  function online(count, failed) {
    units(count, 'count');
    units(failed, 'failed');
    check(failed <= count, '故障數不能超過總數 / Failed units exceed total units.');
    return count - failed;
  }
  // Round only residuals at machine precision near a capacity boundary.
  function diff(x, y) {
    const d = x - y;
    return Math.abs(d) <= 16 * Number.EPSILON * Math.max(Math.abs(x), Math.abs(y)) ? 0 : d;
  }
  function needed(demand, single) {
    const n = demand / single;
    const nearest = Math.round(n);
    const count = nearest > 0 && diff(n, nearest) === 0 ? nearest : Math.ceil(n);
    units(count, 'required');
    return count;
  }
  function result(out) {
    check(Object.values(out).every(v => typeof v !== 'number' || Number.isFinite(v)),
      '請檢查單位與數值範圍 / Check input units and range.');
    return out;
  }

  // A single linear V-I characteristic. slopeMOhm is the positive magnitude
  // of -dV/dI. The extension beyond 100% has no current limit or foldback.
  function droop(input) {
    const {noLoadV, fullLoadV, loadPct, ratedA} = read(defaults.droop, input);
    positive(ratedA, 'ratedA');
    positive(fullLoadV, 'fullLoadV');
    check(noLoadV >= fullLoadV, '空載電壓須不低於滿載電壓 / No-load voltage must be ≥ full-load voltage.');
    const slopeMOhm = (noLoadV - fullLoadV) / ratedA * 1000;
    const currentA = ratedA * (loadPct / 100);
    const outputV = noLoadV - (noLoadV - fullLoadV) * (loadPct / 100);
    positive(outputV, 'outputV');
    return result({slopeMOhm, outputV, currentA, powerKW: outputV * currentA / 1000,
      ratedKW: fullLoadV * ratedA / 1000, overload: loadPct > 100});
  }

  // The 800 V input is at the converter. Hold the receiving LV bus fixed by
  // compensating for the entire low-voltage supply and return path. No HV
  // wiring, rectifier, downstream converters or regulation limits are modeled.
  function route(input) {
    const {railV, demandKW, loopMOhm, etaPct} = read(defaults.route, input);
    check([6, 12, 48, 50, 51, 54].includes(railV), '接收端母線 / Receiving bus: 6, 12, 48, 50, 51, 54 V.');
    const eta = ratio(etaPct, 'etaPct');
    const currentA = demandKW * 1000 / railV;
    const dropV = currentA * (loopMOhm / 1000);
    const sendV = railV + dropV;
    const lineW = dropV * currentA;
    const stageOutKW = demandKW + lineW / 1000;
    const inputKW = stageOutKW / eta;
    const inputA = inputKW * 1000 / 800;
    const stageW = (inputKW - stageOutKW) * 1000;
    return result({currentA, dropV, sendV, lineW, stageOutKW, inputKW, inputA, stageW,
      totalW: lineW + stageW, efficiencyPct: demandKW > 0 ? demandKW / inputKW * 100 : null});
  }

  // All modules share the same input cap. A failure removes one output
  // module, without reducing the independently specified input cap.
  function shelf(input) {
    const {unitKW, count, inputLimitKW, etaPct, failed, demandKW} = read(defaults.shelf, input);
    positive(unitKW, 'unitKW');
    const remaining = online(count, failed);
    const eta = ratio(etaPct, 'etaPct');
    const ratedKW = unitKW * count;
    const afterRatedKW = unitKW * remaining;
    const inputCapKW = inputLimitKW * eta;
    const limit = kw => {
      const d = diff(kw, inputCapKW);
      return d === 0 ? 'both' : d < 0 ? 'module' : 'input';
    };
    const availableKW = Math.min(ratedKW, inputCapKW);
    const afterKW = Math.min(afterRatedKW, inputCapKW);
    const marginKW = diff(availableKW, demandKW);
    const afterMarginKW = diff(afterKW, demandKW);
    return result({ratedKW, inputCapKW, remaining, afterRatedKW, availableKW, afterKW,
      marginKW, afterMarginKW, limiter: limit(ratedKW), afterLimiter: limit(afterRatedKW),
      canSupply: marginKW >= 0, afterCanSupply: afterMarginKW >= 0, requiredInputKW: demandKW / eta});
  }

  // The source covers the base load at all times. It serves the high pulse
  // first, then recharges during the low interval. An ideal power buffer
  // starts full. Wh quantities except deliveredWh are on the storage side.
  // No charge/discharge power rating, SOC taper, aging or ESR included.
  function buffer(input) {
    const {baseKW, peakKW, pulseMs, periodMs, sourceKW, chargePct, dischargePct, usableWh}
      = read(defaults.buffer, input);
    positive(periodMs, 'periodMs');
    check(pulseMs <= periodMs, '脈寬不能大於週期 / Pulse width exceeds period.');
    check(peakKW >= baseKW, '峰值不能低於基載 / Peak is below base load.');
    check(sourceKW >= baseKW, '電源上限須涵蓋基載 / Source must cover base load.');
    const charge = ratio(chargePct, 'chargePct'), discharge = ratio(dischargePct, 'dischargePct');
    const averageKW = baseKW + (peakKW - baseKW) * (pulseMs / periodMs);
    const deficitKW = Math.max(0, peakKW - sourceKW);
    const deliveredWh = deficitKW * pulseMs / 3600;
    const drawWh = deliveredWh / discharge;
    const headroomKW = sourceKW - baseKW;
    const offMs = periodMs - pulseMs;
    const rechargeMs = drawWh === 0 ? 0 : headroomKW === 0 ? null : drawWh * 3600 / (headroomKW * charge);
    const recoverableWh = headroomKW * charge * offMs / 3600;
    const shortfallWh = Math.max(0, diff(drawWh, recoverableWh));
    const capacityMarginWh = diff(usableWh, drawWh);
    const canCover = capacityMarginWh >= 0;
    const canRecharge = shortfallWh === 0;
    return result({averageKW, deficitKW, deliveredWh, drawWh, headroomKW, offMs, rechargeMs,
      recoverableWh, shortfallWh, capacityMarginWh, canCover, canRecharge,
      sustainable: canCover && canRecharge});
  }

  // A and B are two complete equivalent DC paths, not per-phase values.
  // Positive savedW favors B. Equal phase sharing is assumed for rating only.
  function vpd(input) {
    const {aUOhm, bUOhm, currentA, coreV, phases, phaseRatedA} = read(defaults.vpd, input);
    positive(coreV, 'coreV');
    positive(phaseRatedA, 'phaseRatedA');
    units(phases, 'phases', 1);
    const aDropMV = currentA * aUOhm / 1000, bDropMV = currentA * bUOhm / 1000;
    const aLossW = aDropMV * currentA / 1000, bLossW = bDropMV * currentA / 1000;
    const phaseA = currentA / phases;
    const minPhases = needed(currentA, phaseRatedA);
    return result({aDropMV, bDropMV, aLossW, bLossW, savedW: aLossW - bLossW,
      aDropPct: aDropMV / (10 * coreV), bDropPct: bDropMV / (10 * coreV),
      phaseA, phasePct: phaseA / phaseRatedA * 100, minPhases,
      withinRating: phases >= minPhases, coreW: coreV * currentA});
  }

  // Upstream and hot-swap limits are specified at the IBC input.
  // Board and module limits are specified at its output. Only the IBC
  // dissipates modeled power. Input and loss are calculated at served load.
  function pdb(input) {
    const {upstreamKW, boardKW, hotSwapKW, etaPct, unitKW, count, demandKW} = read(defaults.pdb, input);
    positive(unitKW, 'unitKW');
    units(count, 'count');
    const eta = ratio(etaPct, 'etaPct');
    const upstreamOutKW = upstreamKW * eta, hotSwapOutKW = hotSwapKW * eta;
    const moduleOutKW = unitKW * count;
    const caps = {upstream: upstreamOutKW, hotSwap: hotSwapOutKW, board: boardKW, module: moduleOutKW};
    const availableKW = Math.min(...Object.values(caps));
    const limits = Object.keys(caps).filter(k => diff(caps[k], availableKW) === 0);
    const limiter = limits.length === 1 ? limits[0] : 'tie';
    const marginKW = diff(availableKW, demandKW);
    const servedKW = Math.min(demandKW, availableKW);
    const inputKW = servedKW / eta;
    return result({upstreamOutKW, hotSwapOutKW, moduleOutKW, availableKW, inputKW,
      lossW: (inputKW - servedKW) * 1000, limiter, limits, marginKW, canSupply: marginKW >= 0});
  }

  // A common header distributes all racks' flow evenly among active CDUs.
  // Only thermal capacity is checked. Required flow is not a pump guarantee.
  function plant(input) {
    const {liquidKW, racks, cduKW, count, failed, flowLpm} = read(defaults.plant, input);
    units(racks, 'racks', 1);
    positive(cduKW, 'cduKW');
    const remaining = online(count, failed);
    const demandKW = liquidKW * racks, totalLpm = flowLpm * racks;
    const availableKW = count * cduKW, afterKW = remaining * cduKW;
    const marginKW = diff(availableKW, demandKW), afterMarginKW = diff(afterKW, demandKW);
    return result({demandKW, totalLpm, availableKW, marginKW, remaining, afterKW, afterMarginKW,
      required: needed(demandKW, cduKW), canSupply: marginKW >= 0, afterCanSupply: afterMarginKW >= 0,
      perCDULpm: count ? totalLpm / count : null, afterPerCDULpm: remaining ? totalLpm / remaining : null});
  }
  return Object.freeze({defaults, droop, route, shelf, buffer, vpd, pdb, plant});
});
