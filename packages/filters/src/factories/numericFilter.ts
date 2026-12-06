import type { Codec } from "@upsrt/persistence";
import { Schema } from "effect";
import { defineFilter, type Filter, type FilterOptions } from "../filter.ts";

/** Bounds of a numeric Filter. A value outside them is rejected, never clamped. */
export interface NumericBounds {
  /** The smallest accepted value. */
  readonly min?: number;
  /** The largest accepted value. */
  readonly max?: number;
  /** The gap between accepted values, counted from `min` (or from 0 without one). */
  readonly step?: number;
}

export interface NumericFilterOptions<Id extends string> extends FilterOptions<Id, number>, NumericBounds {}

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

/**
 * Declares a Filter on a single number. A value outside `min` and `max`, or
 * between two steps, is rejected (never clamped): the Filter is then empty.
 */
export const numericFilter = <const Id extends string>(options: NumericFilterOptions<Id>): Filter<Id, number> =>
  defineFilter(
    { kind: "numeric", codec: numberCodec, schema: boundedNumber(options), settings: numericSettings(options) },
    options,
  );
