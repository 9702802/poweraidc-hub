/**
 * Unit conversions shared by all calculators.
 * Internal calc unit system is SI (V, A, Hz, H, F, Ω, W). PCB geometry uses mil.
 */
export const MM_PER_MIL = 0.0254;
/** 1 oz/ft² copper = 1.378 mil (≈ 35.0 µm), the IPC-2221 convention. */
export const MIL_PER_OZ = 1.378;
export const UM_PER_MIL = 25.4;

export type PowerUnit = 'mW' | 'W' | 'kW' | 'MW';
export type EfficiencyUnit = 'fraction' | '%';

export type FreqUnit = 'Hz' | 'kHz' | 'MHz';
export type InductanceUnit = 'nH' | 'uH' | 'mH' | 'H';
export type CapacitanceUnit = 'nF' | 'uF' | 'mF' | 'F';
export type ResistanceUnit = 'mOhm' | 'Ohm';
export type VoltageUnit = 'mV' | 'V';
export type CurrentUnit = 'mA' | 'A';
export type TraceWidthUnit = 'mil' | 'mm';
export type CopperThicknessUnit = 'oz' | 'mil' | 'um';
export type TempRiseUnit = 'C' | 'F';

const POWER_FACTOR: Record<PowerUnit, number> = { mW: 1e-3, W: 1, kW: 1e3, MW: 1e6 };
const FREQ_FACTOR: Record<FreqUnit, number> = { Hz: 1, kHz: 1e3, MHz: 1e6 };
const INDUCTANCE_FACTOR: Record<InductanceUnit, number> = { nH: 1e-9, uH: 1e-6, mH: 1e-3, H: 1 };
const CAPACITANCE_FACTOR: Record<CapacitanceUnit, number> = { nF: 1e-9, uF: 1e-6, mF: 1e-3, F: 1 };
const RESISTANCE_FACTOR: Record<ResistanceUnit, number> = { mOhm: 1e-3, Ohm: 1 };
const VOLTAGE_FACTOR: Record<VoltageUnit, number> = { mV: 1e-3, V: 1 };
const CURRENT_FACTOR: Record<CurrentUnit, number> = { mA: 1e-3, A: 1 };

export function milToMm(mil: number): number {
  return mil * MM_PER_MIL;
}
export function mmToMil(mm: number): number {
  return mm / MM_PER_MIL;
}
export function ozToMil(oz: number): number {
  return oz * MIL_PER_OZ;
}
export function milToOz(mil: number): number {
  return mil / MIL_PER_OZ;
}
export function umToMil(um: number): number {
  return um / UM_PER_MIL;
}
export function milToUm(mil: number): number {
  return mil * UM_PER_MIL;
}

/** Temperature DIFFERENCE conversion (no 32° offset). */
export function deltaCtoF(dc: number): number {
  return dc * (9 / 5);
}
export function deltaFtoC(df: number): number {
  return df * (5 / 9);
}

export function toWatts(value: number, unit: PowerUnit): number {
  return value * POWER_FACTOR[unit];
}
export function fromWatts(watts: number, unit: PowerUnit): number {
  return watts / POWER_FACTOR[unit];
}

/** Converts 98 (%) or 0.98 (fraction) to a fraction. Does not range-check. */
export function toEfficiencyFraction(value: number, unit: EfficiencyUnit): number {
  return unit === '%' ? value / 100 : value;
}
export function fromEfficiencyFraction(fraction: number, unit: EfficiencyUnit): number {
  return unit === '%' ? fraction * 100 : fraction;
}

export function toHertz(value: number, unit: FreqUnit): number {
  return value * FREQ_FACTOR[unit];
}
export function fromHertz(hz: number, unit: FreqUnit): number {
  return hz / FREQ_FACTOR[unit];
}

export function toHenries(value: number, unit: InductanceUnit): number {
  return value * INDUCTANCE_FACTOR[unit];
}
export function fromHenries(henries: number, unit: InductanceUnit): number {
  return henries / INDUCTANCE_FACTOR[unit];
}

export function toFarads(value: number, unit: CapacitanceUnit): number {
  return value * CAPACITANCE_FACTOR[unit];
}
export function fromFarads(farads: number, unit: CapacitanceUnit): number {
  return farads / CAPACITANCE_FACTOR[unit];
}

export function toOhms(value: number, unit: ResistanceUnit): number {
  return value * RESISTANCE_FACTOR[unit];
}
export function fromOhms(ohms: number, unit: ResistanceUnit): number {
  return ohms / RESISTANCE_FACTOR[unit];
}

export function toVolts(value: number, unit: VoltageUnit): number {
  return value * VOLTAGE_FACTOR[unit];
}
export function fromVolts(volts: number, unit: VoltageUnit): number {
  return volts / VOLTAGE_FACTOR[unit];
}

export function toAmps(value: number, unit: CurrentUnit): number {
  return value * CURRENT_FACTOR[unit];
}
export function fromAmps(amps: number, unit: CurrentUnit): number {
  return amps / CURRENT_FACTOR[unit];
}

export function widthToMil(value: number, unit: TraceWidthUnit): number {
  return unit === 'mm' ? mmToMil(value) : value;
}
export function widthFromMil(mil: number, unit: TraceWidthUnit): number {
  return unit === 'mm' ? milToMm(mil) : mil;
}

export function thicknessToMil(value: number, unit: CopperThicknessUnit): number {
  if (unit === 'oz') return ozToMil(value);
  if (unit === 'um') return umToMil(value);
  return value;
}
export function thicknessFromMil(mil: number, unit: CopperThicknessUnit): number {
  if (unit === 'oz') return milToOz(mil);
  if (unit === 'um') return milToUm(mil);
  return mil;
}

export function tempRiseToC(value: number, unit: TempRiseUnit): number {
  return unit === 'F' ? deltaFtoC(value) : value;
}
export function tempRiseFromC(dc: number, unit: TempRiseUnit): number {
  return unit === 'F' ? deltaCtoF(dc) : dc;
}
