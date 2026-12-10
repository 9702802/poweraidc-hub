/**
 * IPC-2221 trace current capacity:  I = k · ΔT^0.44 · A^0.725
 *   I in A, ΔT in °C (rise above ambient), A = cross-section in mil² (= width_mil × thickness_mil)
 *   k = 0.048 external layers, 0.024 internal layers.
 * Valid range of the curve fit: I ≤ 35 A, 10 °C ≤ ΔT ≤ 100 °C. Outside → warning (still computed).
 */
export type Layer = 'external' | 'internal';
export const IPC2221_K: Readonly<Record<Layer, number>> = { external: 0.048, internal: 0.024 };
export const IPC2221_EXP_DT = 0.44;
export const IPC2221_EXP_AREA = 0.725;
export const IPC2221_LIMITS = { maxCurrent: 35, minDeltaT: 10, maxDeltaT: 100 } as const;
export type IpcWarning = 'CURRENT_OUT_OF_RANGE' | 'DELTA_T_OUT_OF_RANGE';

export interface CapacityInput {
  widthMil: number;
  thicknessMil: number;
  deltaT: number;
  layer: Layer;
}
export interface WidthInput {
  current: number;
  thicknessMil: number;
  deltaT: number;
  layer: Layer;
}
export interface RiseInput {
  current: number;
  widthMil: number;
  thicknessMil: number;
  layer: Layer;
}

function assertPositiveFinite(value: number, name: string): void {
  if (!Number.isFinite(value) || value <= 0) {
    throw new RangeError(`${name} must be a finite number > 0`);
  }
}

function getK(layer: Layer): number {
  const k = IPC2221_K[layer];
  if (k === undefined) {
    throw new RangeError(`invalid layer: ${String(layer)}`);
  }
  return k;
}

function evaluateWarnings(current: number, deltaT: number): IpcWarning[] {
  const warnings: IpcWarning[] = [];
  if (current > IPC2221_LIMITS.maxCurrent) {
    warnings.push('CURRENT_OUT_OF_RANGE');
  }
  if (deltaT < IPC2221_LIMITS.minDeltaT || deltaT > IPC2221_LIMITS.maxDeltaT) {
    warnings.push('DELTA_T_OUT_OF_RANGE');
  }
  return warnings;
}

export function traceCurrent(i: CapacityInput): { current: number; areaMil2: number; warnings: IpcWarning[] } {
  assertPositiveFinite(i.widthMil, 'widthMil');
  assertPositiveFinite(i.thicknessMil, 'thicknessMil');
  assertPositiveFinite(i.deltaT, 'deltaT');
  const k = getK(i.layer);

  const areaMil2 = i.widthMil * i.thicknessMil;
  const current = k * Math.pow(i.deltaT, IPC2221_EXP_DT) * Math.pow(areaMil2, IPC2221_EXP_AREA);
  return { current, areaMil2, warnings: evaluateWarnings(current, i.deltaT) };
}

export function traceWidth(i: WidthInput): { widthMil: number; areaMil2: number; warnings: IpcWarning[] } {
  assertPositiveFinite(i.current, 'current');
  assertPositiveFinite(i.thicknessMil, 'thicknessMil');
  assertPositiveFinite(i.deltaT, 'deltaT');
  const k = getK(i.layer);

  const areaMil2 = Math.pow(i.current / (k * Math.pow(i.deltaT, IPC2221_EXP_DT)), 1 / IPC2221_EXP_AREA);
  const widthMil = areaMil2 / i.thicknessMil;
  return { widthMil, areaMil2, warnings: evaluateWarnings(i.current, i.deltaT) };
}

export function traceTemperatureRise(i: RiseInput): { deltaT: number; areaMil2: number; warnings: IpcWarning[] } {
  assertPositiveFinite(i.current, 'current');
  assertPositiveFinite(i.widthMil, 'widthMil');
  assertPositiveFinite(i.thicknessMil, 'thicknessMil');
  const k = getK(i.layer);

  const areaMil2 = i.widthMil * i.thicknessMil;
  const deltaT = Math.pow(i.current / (k * Math.pow(areaMil2, IPC2221_EXP_AREA)), 1 / IPC2221_EXP_DT);
  return { deltaT, areaMil2, warnings: evaluateWarnings(i.current, deltaT) };
}
