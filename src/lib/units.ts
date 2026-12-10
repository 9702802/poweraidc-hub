/**
 * STUB — to be implemented by the site builder. The tests in tests/calc/ are the spec.
 * Unit conversions shared by all calculators. Internal calc unit system is SI (V, A, Hz, H, F, Ω, W). PCB geometry uses mil. */
export const MM_PER_MIL = 0.0254;
/** 1 oz/ft² copper = 1.378 mil (≈ 35.0 µm), the IPC-2221 convention. */
export const MIL_PER_OZ = 1.378;
export const UM_PER_MIL = 25.4;

export type PowerUnit = 'mW' | 'W' | 'kW' | 'MW';
export type EfficiencyUnit = 'fraction' | '%';

const POWER_FACTOR: Record<PowerUnit, number> = { mW: 1e-3, W: 1, kW: 1e3, MW: 1e6 };

export function milToMm(mil: number): number {
  throw new Error('NOT_IMPLEMENTED: milToMm');
}
export function mmToMil(mm: number): number {
  throw new Error('NOT_IMPLEMENTED: mmToMil');
}
export function ozToMil(oz: number): number {
  throw new Error('NOT_IMPLEMENTED: ozToMil');
}
export function milToOz(mil: number): number {
  throw new Error('NOT_IMPLEMENTED: milToOz');
}
export function umToMil(um: number): number {
  throw new Error('NOT_IMPLEMENTED: umToMil');
}
export function milToUm(mil: number): number {
  throw new Error('NOT_IMPLEMENTED: milToUm');
}
/** Temperature DIFFERENCE conversion (no 32° offset). */
export function deltaCtoF(dc: number): number {
  throw new Error('NOT_IMPLEMENTED: deltaCtoF');
}
export function deltaFtoC(df: number): number {
  throw new Error('NOT_IMPLEMENTED: deltaFtoC');
}
export function toWatts(value: number, unit: PowerUnit): number {
  throw new Error('NOT_IMPLEMENTED: toWatts');
}
export function fromWatts(watts: number, unit: PowerUnit): number {
  throw new Error('NOT_IMPLEMENTED: fromWatts');
}
/** Converts 98 (%) or 0.98 (fraction) to a fraction. Does not range-check. */
export function toEfficiencyFraction(value: number, unit: EfficiencyUnit): number {
  throw new Error('NOT_IMPLEMENTED: toEfficiencyFraction');
}
