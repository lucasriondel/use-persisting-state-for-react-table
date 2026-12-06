import { defineFilter, type Filter, type FilterOptions } from "../filter.ts";
import { boundedNumber, type NumericBounds, numberCodec, numericSettings } from "./numberBounds.ts";

export interface NumericFilterOptions<Id extends string> extends FilterOptions<Id, number>, NumericBounds {}

/**
 * Declares a Filter on a single number. A value outside `min` and `max`, or
 * between two steps, is rejected (never clamped): the Filter is then empty.
 */
export const numericFilter = <const Id extends string>(options: NumericFilterOptions<Id>): Filter<Id, number> =>
  defineFilter(
    { kind: "numeric", codec: numberCodec, schema: boundedNumber(options), settings: numericSettings(options) },
    options,
  );
