// Numbers shared by the numeric Filters: how a number is saved, and the
// bounds a number must fall within.
import type { Codec } from "@upsrt/persistence";
import { Schema } from "effect";

/** Bounds of a numeric Filter. A value outside them is rejected, never clamped. */
export interface NumericBounds {
  /** The smallest accepted value. */
  readonly min?: number;
  /** The largest accepted value. */
  readonly max?: number;
  /** The gap between accepted values, counted from `min` (or from 0 without one). */
  readonly step?: number;
}

/** Saves the number as digits. A blank saved string restores as `NaN`, not `0`. */
export const numberCodec: Codec<number> = {
  encode: (value) => String(value),
  decode: (raw) => (raw.trim() === "" ? Number.NaN : Number(raw)),
};

/** True when `value` is a whole number of steps away from `origin`, give or take rounding errors. */
const isOnStep = (value: number, origin: number, step: number): boolean => {
  const steps = (value - origin) / step;
  return Math.abs(steps - Math.round(steps)) < 1e-9;
};

/** Accepts the finite numbers within the bounds and on a step. */
export const boundedNumber = ({ min, max, step }: NumericBounds) =>
  Schema.Number.check(
    Schema.isFinite(),
    ...(min === undefined ? [] : [Schema.isGreaterThanOrEqualTo(min)]),
    ...(max === undefined ? [] : [Schema.isLessThanOrEqualTo(max)]),
    ...(step === undefined ? [] : [Schema.makeFilter((value: number) => isOnStep(value, min ?? 0, step))]),
  );

/** The bounds alone, for a Filter's signature. */
export const numericSettings = ({ min, max, step }: NumericBounds) => ({ min, max, step });
