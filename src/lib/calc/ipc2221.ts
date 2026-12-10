/**
 * STUB — to be implemented by the site builder. The tests in tests/calc/ are the spec.
 *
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

export interface CapacityInput { widthMil: number; thicknessMil: number; deltaT: number; layer: Layer }
export interface WidthInput { current: number; thicknessMil: number; deltaT: number; layer: Layer }
export interface RiseInput { current: number; widthMil: number; thicknessMil: number; layer: Layer }


export function traceCurrent(i: CapacityInput): { current: number; areaMil2: number; warnings: IpcWarning[] } {
  throw new Error('NOT_IMPLEMENTED: traceCurrent');
}

export function traceWidth(i: WidthInput): { widthMil: number; areaMil2: number; warnings: IpcWarning[] } {
  throw new Error('NOT_IMPLEMENTED: traceWidth');
}

export function traceTemperatureRise(i: RiseInput): { deltaT: number; areaMil2: number; warnings: IpcWarning[] } {
  throw new Error('NOT_IMPLEMENTED: traceTemperatureRise');
}
