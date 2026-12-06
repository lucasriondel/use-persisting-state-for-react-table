import type { Codec } from "@upsrt/persistence";
import { Schema, SchemaGetter } from "effect";
import { defineFilter } from "../defineFilter.ts";
import type { Filter, FilterOptions } from "../filter.ts";
import type { NumericBounds } from "./bounds.ts";
import { boundedNumber, numberCodec, numericSettings } from "./boundedNumber.ts";

/** A numeric range: `[from, to]`, both included, with `from <= to`. */
export type NumericRange = readonly [from: number, to: number];

export interface NumericRangeFilterOptions<Id extends string> extends FilterOptions<Id, NumericRange>, NumericBounds {}

/** Saves both ends separated by a comma: `"50000,80000"`. */
const rangeCodec: Codec<NumericRange> = {
  encode: ([from, to]) => `${numberCodec.encode(from)},${numberCodec.encode(to)}`,
  decode: (raw) => {
    const [from, to, ...rest] = raw.split(",").map(numberCodec.decode);
    return to === undefined || rest.length > 0 ? [Number.NaN, Number.NaN] : [from as number, to];
  },
};

const order = ([from, to]: NumericRange): NumericRange => (from <= to ? [from, to] : [to, from]);

/** Accepts two numbers within the bounds, and puts them in order. */
const orderedRange = (bounds: NumericBounds): Schema.Decoder<NumericRange> => {
  const end = boundedNumber(bounds);
  return Schema.Tuple([end, end]).pipe(
    Schema.decodeTo(Schema.Tuple([Schema.Number, Schema.Number]), {
      decode: SchemaGetter.transform(order),
      encode: SchemaGetter.transform(order),
    }),
  );
};

/**
 * Declares a Filter on a range of numbers, both ends included. A reversed
 * range is put back in order. An end outside `min` and `max`, or between two
 * steps, is rejected (never clamped): the Filter is then empty.
 */
export const numericRangeFilter = <const Id extends string>(
  options: NumericRangeFilterOptions<Id>,
): Filter<Id, NumericRange> =>
  defineFilter(
    { kind: "numericRange", codec: rangeCodec, schema: orderedRange(options), settings: numericSettings(options) },
    options,
  );
