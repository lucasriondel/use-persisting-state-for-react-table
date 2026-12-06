import type { Codec } from "@upsrt/persistence";
import { Schema } from "effect";
import { defineFilter } from "../defineFilter.ts";
import type { Filter, FilterOptions } from "../filter.ts";

export interface BooleanFilterOptions<Id extends string> extends FilterOptions<Id, boolean> {}

/** Saves `true` and `false` as those words; any other saved text is rejected. */
const booleanCodec: Codec<boolean> = {
  encode: (value) => String(value),
  decode: (raw) => {
    if (raw === "true") return true;
    if (raw === "false") return false;
    throw new Error(`Not a boolean: "${raw}"`);
  },
};

/** Declares a yes/no Filter. Its value is `true` or `false`; `false` is a value, not an empty Filter. */
export const booleanFilter = <const Id extends string>(options: BooleanFilterOptions<Id>): Filter<Id, boolean> =>
  defineFilter({ kind: "boolean", codec: booleanCodec, schema: Schema.Boolean }, options);
