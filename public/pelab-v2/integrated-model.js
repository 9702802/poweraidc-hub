/* Port of the existing PE.LAB calculator source; generated from original TypeScript. */
(function(root){'use strict';
const api={};
{
const MM_PER_MIL = 0.0254;
const MIL_PER_OZ = 1.378;
const UM_PER_MIL = 25.4;
const POWER_FACTOR = {
    mW: 1e-3,
    W: 1,
    kW: 1e3,
    MW: 1e6
};
const FREQ_FACTOR = {
    Hz: 1,
    kHz: 1e3,
    MHz: 1e6
};
const INDUCTANCE_FACTOR = {
    nH: 1e-9,
    uH: 1e-6,
    mH: 1e-3,
    H: 1
};
const CAPACITANCE_FACTOR = {
    nF: 1e-9,
    uF: 1e-6,
    mF: 1e-3,
    F: 1
};
const RESISTANCE_FACTOR = {
    mOhm: 1e-3,
    Ohm: 1
};
const VOLTAGE_FACTOR = {
    mV: 1e-3,
    V: 1
};
const CURRENT_FACTOR = {
    mA: 1e-3,
    A: 1
};
function milToMm(mil) {
    return mil * MM_PER_MIL;
}
function mmToMil(mm) {
    return mm / MM_PER_MIL;
}
function ozToMil(oz) {
    return oz * MIL_PER_OZ;
}
function milToOz(mil) {
    return mil / MIL_PER_OZ;
}
function umToMil(um) {
    return um / UM_PER_MIL;
}
function milToUm(mil) {
    return mil * UM_PER_MIL;
}
function deltaCtoF(dc) {
    return dc * (9 / 5);
}
function deltaFtoC(df) {
    return df * (5 / 9);
}
function toWatts(value, unit) {
    return value * POWER_FACTOR[unit];
}
function fromWatts(watts, unit) {
    return watts / POWER_FACTOR[unit];
}
function toEfficiencyFraction(value, unit) {
    return unit === '%' ? value / 100 : value;
}
function fromEfficiencyFraction(fraction, unit) {
    return unit === '%' ? fraction * 100 : fraction;
}
function toHertz(value, unit) {
    return value * FREQ_FACTOR[unit];
}
function fromHertz(hz, unit) {
    return hz / FREQ_FACTOR[unit];
}
function toHenries(value, unit) {
    return value * INDUCTANCE_FACTOR[unit];
}
function fromHenries(henries, unit) {
    return henries / INDUCTANCE_FACTOR[unit];
}
function toFarads(value, unit) {
    return value * CAPACITANCE_FACTOR[unit];
}
function fromFarads(farads, unit) {
    return farads / CAPACITANCE_FACTOR[unit];
}
function toOhms(value, unit) {
    return value * RESISTANCE_FACTOR[unit];
}
function fromOhms(ohms, unit) {
    return ohms / RESISTANCE_FACTOR[unit];
}
function toVolts(value, unit) {
    return value * VOLTAGE_FACTOR[unit];
}
function fromVolts(volts, unit) {
    return volts / VOLTAGE_FACTOR[unit];
}
function toAmps(value, unit) {
    return value * CURRENT_FACTOR[unit];
}
function fromAmps(amps, unit) {
    return amps / CURRENT_FACTOR[unit];
}
function widthToMil(value, unit) {
    return unit === 'mm' ? mmToMil(value) : value;
}
function widthFromMil(mil, unit) {
    return unit === 'mm' ? milToMm(mil) : mil;
}
function thicknessToMil(value, unit) {
    if (unit === 'oz') return ozToMil(value);
    if (unit === 'um') return umToMil(value);
    return value;
}
function thicknessFromMil(mil, unit) {
    if (unit === 'oz') return milToOz(mil);
    if (unit === 'um') return milToUm(mil);
    return mil;
}
function tempRiseToC(value, unit) {
    return unit === 'F' ? deltaFtoC(value) : value;
}
function tempRiseFromC(dc, unit) {
    return unit === 'F' ? deltaCtoF(dc) : dc;
}

Object.assign(api,{MM_PER_MIL,MIL_PER_OZ,UM_PER_MIL,milToMm,mmToMil,ozToMil,milToOz,umToMil,milToUm,deltaCtoF,deltaFtoC,toWatts,fromWatts,toEfficiencyFraction,fromEfficiencyFraction,toHertz,fromHertz,toHenries,fromHenries,toFarads,fromFarads,toOhms,fromOhms,toVolts,fromVolts,toAmps,fromAmps,widthToMil,widthFromMil,thicknessToMil,thicknessFromMil,tempRiseToC,tempRiseFromC});
}
{
function assertPositiveFinite(value, name) {
    if (!Number.isFinite(value) || value <= 0) {
        throw new RangeError(`${name} must be a finite number > 0`);
    }
}
function assertNonNegativeFinite(value, name) {
    if (!Number.isFinite(value) || value < 0) {
        throw new RangeError(`${name} must be a finite number >= 0`);
    }
}
function buckSteadyState(input) {
    const { vin, vout, fsw, inductance, capacitance, iout, esr = 0 } = input;
    assertPositiveFinite(vin, 'vin');
    assertPositiveFinite(vout, 'vout');
    if (vout >= vin) {
        throw new RangeError('vout must be strictly less than vin for a Buck converter');
    }
    assertPositiveFinite(fsw, 'fsw');
    assertPositiveFinite(inductance, 'inductance');
    assertPositiveFinite(capacitance, 'capacitance');
    assertNonNegativeFinite(iout, 'iout');
    assertNonNegativeFinite(esr, 'esr');
    const duty = vout / vin;
    const deltaIL = (vin - vout) * duty / (inductance * fsw);
    const deltaVoutCap = deltaIL / (8 * fsw * capacitance);
    const deltaVoutEsr = deltaIL * esr;
    const deltaVout = deltaVoutCap + deltaVoutEsr;
    const ilPeak = iout + deltaIL / 2;
    const ilValley = iout - deltaIL / 2;
    const mode = iout < deltaIL / 2 ? 'DCM' : 'CCM';
    const warnings = mode === 'DCM' ? [
        'DCM_CCM_FORMULAS_INVALID'
    ] : [];
    return {
        duty,
        deltaIL,
        ilPeak,
        ilValley,
        deltaVoutCap,
        deltaVoutEsr,
        deltaVout,
        mode,
        warnings
    };
}

Object.assign(api,{buckSteadyState});
}
{
function lossFromEfficiency(i) {
    const { pout, efficiency } = i;
    if (!Number.isFinite(pout) || pout < 0) {
        throw new RangeError('pout must be a finite number >= 0');
    }
    if (!Number.isFinite(efficiency) || efficiency <= 0 || efficiency > 1) {
        throw new RangeError('efficiency must be a finite fraction in (0, 1]');
    }
    if (pout === 0) {
        return {
            pin: 0,
            ploss: 0
        };
    }
    const pin = pout / efficiency;
    const ploss = pin - pout;
    return {
        pin,
        ploss
    };
}
function efficiencyFromPowers(i) {
    const { pin, pout } = i;
    if (!Number.isFinite(pin) || pin <= 0) {
        throw new RangeError('pin must be a finite number > 0');
    }
    if (!Number.isFinite(pout) || pout < 0) {
        throw new RangeError('pout must be a finite number >= 0');
    }
    if (pout > pin) {
        throw new RangeError('pout cannot exceed pin');
    }
    const efficiency = pout / pin;
    const ploss = pin - pout;
    return {
        efficiency,
        ploss
    };
}

Object.assign(api,{lossFromEfficiency,efficiencyFromPowers});
}
{
const IPC2221_K = {
    external: 0.048,
    internal: 0.024
};
const IPC2221_EXP_DT = 0.44;
const IPC2221_EXP_AREA = 0.725;
const IPC2221_LIMITS = {
    maxCurrent: 35,
    minDeltaT: 10,
    maxDeltaT: 100
};
function assertPositiveFinite(value, name) {
    if (!Number.isFinite(value) || value <= 0) {
        throw new RangeError(`${name} must be a finite number > 0`);
    }
}
function getK(layer) {
    const k = IPC2221_K[layer];
    if (k === undefined) {
        throw new RangeError(`invalid layer: ${String(layer)}`);
    }
    return k;
}
function evaluateWarnings(current, deltaT) {
    const warnings = [];
    if (current > IPC2221_LIMITS.maxCurrent) {
        warnings.push('CURRENT_OUT_OF_RANGE');
    }
    if (deltaT < IPC2221_LIMITS.minDeltaT || deltaT > IPC2221_LIMITS.maxDeltaT) {
        warnings.push('DELTA_T_OUT_OF_RANGE');
    }
    return warnings;
}
function traceCurrent(i) {
    assertPositiveFinite(i.widthMil, 'widthMil');
    assertPositiveFinite(i.thicknessMil, 'thicknessMil');
    assertPositiveFinite(i.deltaT, 'deltaT');
    const k = getK(i.layer);
    const areaMil2 = i.widthMil * i.thicknessMil;
    const current = k * Math.pow(i.deltaT, IPC2221_EXP_DT) * Math.pow(areaMil2, IPC2221_EXP_AREA);
    return {
        current,
        areaMil2,
        warnings: evaluateWarnings(current, i.deltaT)
    };
}
function traceWidth(i) {
    assertPositiveFinite(i.current, 'current');
    assertPositiveFinite(i.thicknessMil, 'thicknessMil');
    assertPositiveFinite(i.deltaT, 'deltaT');
    const k = getK(i.layer);
    const areaMil2 = Math.pow(i.current / (k * Math.pow(i.deltaT, IPC2221_EXP_DT)), 1 / IPC2221_EXP_AREA);
    const widthMil = areaMil2 / i.thicknessMil;
    return {
        widthMil,
        areaMil2,
        warnings: evaluateWarnings(i.current, i.deltaT)
    };
}
function traceTemperatureRise(i) {
    assertPositiveFinite(i.current, 'current');
    assertPositiveFinite(i.widthMil, 'widthMil');
    assertPositiveFinite(i.thicknessMil, 'thicknessMil');
    const k = getK(i.layer);
    const areaMil2 = i.widthMil * i.thicknessMil;
    const deltaT = Math.pow(i.current / (k * Math.pow(areaMil2, IPC2221_EXP_AREA)), 1 / IPC2221_EXP_DT);
    return {
        deltaT,
        areaMil2,
        warnings: evaluateWarnings(i.current, deltaT)
    };
}

Object.assign(api,{IPC2221_K,IPC2221_EXP_DT,IPC2221_EXP_AREA,IPC2221_LIMITS,traceCurrent,traceWidth,traceTemperatureRise});
}
api.gateDrive=(q,v,f,n)=>{if(![q,v,f,n].every(Number.isFinite)||q<0||v<0||f<0||!Number.isInteger(n)||n<1)throw new RangeError('請輸入非負 Qg、V、f 與正整數 N');return q*v*f*n;};
api.lossBudget=(pout,target,actualLoss)=>{const allowed=api.lossFromEfficiency({pout,efficiency:target}).ploss;if(!Number.isFinite(actualLoss)||actualLoss<0)throw new RangeError('Invalid loss');return {allowed,margin:allowed-actualLoss};};
if(typeof module!=='undefined')module.exports=api;else root.PELabIntegrated=api;
})(typeof window==='undefined'?globalThis:window);
