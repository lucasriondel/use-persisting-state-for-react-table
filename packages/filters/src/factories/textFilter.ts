import type { Codec } from "@upsrt/persistence";
import { Schema } from "effect";
import { defineFilter } from "../defineFilter.ts";
import type { Filter, FilterOptions } from "../filter.ts";

export interface TextFilterOptions<Id extends string> extends FilterOptions<Id, string> {}

/** Saves the text as is: "123" or "true" stay text, they are never parsed. */
const textCodec: Codec<string> = {
  encode: (value) => value,
  decode: (raw) => raw,
};

const NonEmptyText = Schema.String.check(Schema.isMinLength(1));

/** Declares a free-text Filter. Its value is a non-empty string. */
export const textFilter = <const Id extends string>(options: TextFilterOptions<Id>): Filter<Id, string> =>
  defineFilter({ kind: "text", codec: textCodec, schema: NonEmptyText }, options);
