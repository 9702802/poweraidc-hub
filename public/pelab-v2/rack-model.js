/*
 * PE.LAB 4.4 • Steady-state rack planning, no device-specific presets.
 * All percentages are in 0–100 units. Quantities refer to one common output
 * boundary unless their names or comments explicitly state otherwise.
 * References for the balances in this file:
 * https://www.nrel.gov/docs/fy22osti/80583.pdf#page=8
 * https://web.mit.edu/16.unified/www/SPRING/thermodynamics/notes/node131.html
 * https://www.energy.gov/sites/default/files/2014/05/f16/pump.pdf#page=113
 */
(function (root, factory) {
  'use strict';
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.PERack = factory();
})(typeof window === 'undefined' ? globalThis : window, function () {
  'use strict';
  const defaults = Object.freeze({
    shelf: Object.freeze({
      demandKW: 10, moduleKW: 3, deratePct: 10, spares: 1, slots: 6, failed: 1, etaPct: 98
    }),
    bbu: Object.freeze({
      demandKW: 10, minutes: 5, unitKWh: 0.5, unitKW: 3, etaPct: 95,
      usablePct: 80, sohPct: 90, spares: 1, installed: 6
    }),
    cool: Object.freeze({
      heatKW: 10, capturePct: 90, inletC: 25, flowLpm: 15, cpKJ: 4.18,
      rhoKgL: 1, limitC: 35, dropKPa: 50, pumpPct: 60
    }),
    density: Object.freeze({
      powerKW: 3, widthMM: 100, heightMM: 40, depthMM: 250, massKg: 1.5
    })
  });

  function check(ok, msg) {
    if (!ok) throw new RangeError(msg);
  }
  function options(base, inputs) {
    if (inputs === undefined) return base;
    check(inputs !== null && typeof inputs === 'object' && !Array.isArray(inputs),
      '請輸入一組數值參數。');
    const out = { ...base, ...inputs };
    for (const k of Object.keys(base)) check(Number.isFinite(out[k]), k + ' 須為有限數值。');
    return out;
  }
  function positive(value, key) {
    check(value > 0, key + ' 須大於零。');
  }
  function count(x, key, min = 0) {
    check(Number.isSafeInteger(x) && x >= min, key + ' 須為不小於 ' + min + ' 的整數。');
    return x;
  }
  function fraction(value, key) {
    check(value > 0 && value <= 100, key + ' 須大於 0% 且不超過 100%。');
    return value / 100;
  }
  function result(out) {
    check(!Object.values(out).some(x => typeof x === 'number' && !Number.isFinite(x)),
      '數值超出計算範圍，請檢查輸入單位。');
    return out;
  }
  // Treat only roundoff-sized distance from an integer as an exact multiple.
  // The absolute cap prevents the tolerance from approaching a whole module.
  function needed(ratio) {
    const nearest = Math.round(ratio);
    const eps = Math.min(1e-7, 8 * Number.EPSILON * ratio);
    return count(nearest >= 1 && Math.abs(ratio - nearest) <= eps
      ? nearest : Math.ceil(ratio), '需求數量', 1);
  }
  function difference(a, b) {
    const d = a - b;
    return Math.abs(d) <= 8 * Number.EPSILON * Math.max(Math.abs(a), Math.abs(b)) ? 0 : d;
  }

  // Derating applies to each module's rated OUTPUT. Shelves provide slots only.
  // Redundancy and failures count modules, not whole shelves. All installed
  // modules are in parallel. Input and loss are for full demand before faults.
  // Per-online values are the loading REQUIRED to maintain the full demand.
  function shelf(inputs) {
    const { demandKW, moduleKW, deratePct, spares, slots, failed, etaPct } =
      options(defaults.shelf, inputs);
    positive(demandKW, 'demandKW');
    positive(moduleKW, 'moduleKW');
    check(deratePct >= 0 && deratePct < 100, 'deratePct 須介於 0%（含）與 100%（不含）。');
    count(spares, 'spares'); count(slots, 'slots', 1); count(failed, 'failed');
    const eta = fraction(etaPct, 'etaPct');
    const usableKW = moduleKW * (1 - deratePct / 100);
    const required = needed(demandKW / usableKW);
    const installed = count(required + spares, 'installed', 1);
    const shelves = count(Math.ceil(installed / slots), 'shelves', 1);
    const totalSlots = count(shelves * slots, 'totalSlots', 1);
    const emptySlots = totalSlots - installed;
    const online = Math.max(0, installed - failed);
    const redundant = Math.max(0, online - required);
    const shortfall = Math.max(0, required - online);
    const availableKW = online * usableKW;
    const marginKW = difference(availableKW, demandKW);
    const perModuleKW = demandKW / installed;
    const perOnlineKW = online > 0 ? demandKW / online : null;
    const normalPct = Math.min(100, perModuleKW / usableKW * 100);
    const canSupply = online >= required;
    const afterPct = online > 0
      ? Math.min(canSupply ? 100 : Infinity, perOnlineKW / usableKW * 100) : null;
    const inputKW = demandKW / eta;
    const lossW = (inputKW - demandKW) * 1000;
    return result({ usableKW, required, installed, shelves, totalSlots, emptySlots,
      online, redundant, shortfall, availableKW, marginKW, normalPct, afterPct,
      perModuleKW, perOnlineKW, inputKW, lossW, canSupply });
  }

  // unitKW is continuous power at the DC output of one BBU. unitKWh is
  // stored energy before SOH, usable SOC window and discharge-path losses.
  // All available units can run in parallel. If output power is insufficient,
  // runtime at the specified full demand is zero. No power-vs-SOC curve,
  // transient response, replenishment, thermal throttling or EOL power fade.
  function bbu(inputs) {
    const { demandKW, minutes, unitKWh, unitKW, etaPct, usablePct, sohPct,
      spares, installed } = options(defaults.bbu, inputs);
    positive(demandKW, 'demandKW'); positive(minutes, 'minutes');
    positive(unitKWh, 'unitKWh'); positive(unitKW, 'unitKW');
    count(spares, 'spares'); count(installed, 'installed');
    const eta = fraction(etaPct, 'etaPct');
    const usable = fraction(usablePct, 'usablePct');
    const soh = fraction(sohPct, 'sohPct');
    const neededKWh = demandKW * (minutes / 60);
    const perUnitKWh = unitKWh * usable * soh * eta;
    const byEnergy = needed(neededKWh / perUnitKWh);
    const byPower = needed(demandKW / unitKW);
    const required = Math.max(byEnergy, byPower);
    const recommended = count(required + spares, 'recommended', 1);
    const limiter = byPower === byEnergy ? 'both' : byPower > byEnergy ? 'power' : 'energy';
    const availableKWh = installed * perUnitKWh;
    const availableKW = installed * unitKW;
    const canSupply = installed >= byPower;
    const runtimeMin = canSupply ? availableKWh / demandKW * 60 : 0;
    const meetsTarget = installed >= required;
    const afterCount = Math.max(0, installed - spares);
    const afterKWh = afterCount * perUnitKWh;
    const afterKW = afterCount * unitKW;
    const afterCanSupply = afterCount >= byPower;
    const afterMin = afterCanSupply ? afterKWh / demandKW * 60 : 0;
    const afterMeetsTarget = afterCount >= required;
    return result({ neededKWh, perUnitKWh, byEnergy, byPower, required, recommended,
      limiter, availableKWh, availableKW, runtimeMin, afterCount, afterKWh, afterKW,
      afterMin, canSupply, afterCanSupply, meetsTarget, afterMeetsTarget });
  }

  // Single-phase flow, constant properties. limitC is the bulk return-fluid
  // temperature limit. The supplied pressure drop applies at flowLpm only.
  // Pump input is kept separate from heatKW; no pump heat is recirculated.
  function cool(inputs) {
    const { heatKW, capturePct, inletC, flowLpm, cpKJ, rhoKgL, limitC,
      dropKPa, pumpPct } = options(defaults.cool, inputs);
    positive(heatKW, 'heatKW'); positive(flowLpm, 'flowLpm');
    positive(cpKJ, 'cpKJ'); positive(rhoKgL, 'rhoKgL');
    check(capturePct >= 0 && capturePct <= 100, 'capturePct 須介於 0% 與 100%。');
    check(inletC > -273.15 && limitC > inletC, '進液溫度須高於絕對零度且低於回液上限。');
    check(dropKPa >= 0, 'dropKPa 不可為負數。');
    const efficiency = fraction(pumpPct, 'pumpPct');
    const liquidKW = heatKW * (capturePct / 100);
    const airKW = heatKW - liquidKW;
    const massKgS = flowLpm / 60 * rhoKgL;
    const deltaC = liquidKW / (massKgS * cpKJ);
    const outletC = inletC + deltaC;
    const requiredLpm = liquidKW / (cpKJ * (limitC - inletC) * rhoKgL) * 60;
    const marginC = difference(limitC, outletC);
    const hydraulicW = dropKPa * (flowLpm / 60); // kPa · L/s = W
    const pumpW = hydraulicW / efficiency;
    return result({ liquidKW, airKW, massKgS, deltaC, outletC, requiredLpm,
      marginC, hydraulicW, pumpW, withinLimit: marginC >= 0 });
  }

  // Rectangular envelope and total mass of the SAME entity that supplies
  // powerKW at its output. One inch is exactly 25.4 mm.
  function density(inputs) {
    const { powerKW, widthMM, heightMM, depthMM, massKg } = options(defaults.density, inputs);
    positive(powerKW, 'powerKW'); positive(widthMM, 'widthMM');
    positive(heightMM, 'heightMM'); positive(depthMM, 'depthMM'); positive(massKg, 'massKg');
    const volumeL = widthMM * heightMM * depthMM / 1e6;
    const volumeIn3 = volumeL / 0.016387064;
    const kWPerL = powerKW / volumeL;
    const wPerIn3 = powerKW * 1000 / volumeIn3;
    const wPerKg = powerKW * 1000 / massKg;
    return result({ volumeL, volumeIn3, kWPerL, wPerIn3, wPerKg });
  }

  return Object.freeze({ defaults, shelf, bbu, cool, density });
});
