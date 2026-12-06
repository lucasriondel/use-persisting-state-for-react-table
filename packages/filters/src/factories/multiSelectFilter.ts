import type { Codec } from "@upsrt/persistence";
import { Schema, SchemaGetter } from "effect";
import { defineFilter, type Filter, type FilterOptions } from "../filter.ts";
import { optionsOf, type ResolvedOptions, type Resolver, type ResolverOptions } from "../resolver.ts";
import { isOption, optionCodec, type SelectValue } from "./selectOption.ts";

export interface MultiSelectFilterOptions<Id extends string, V extends SelectValue>
  extends FilterOptions<Id, ReadonlyArray<V>>,
    ResolverOptions {
  /** The values the user can pick from. */
  readonly options: Resolver<V>;
}

/**
 * Saves the list as a JSON list of each option's string form, and restores
 * each string as the option with that string form.
 */
const listCodec = <V extends SelectValue>(options: ResolvedOptions<V>): Codec<ReadonlyArray<V>> => {
  const option = optionCodec(options);
  return {
    encode: (values) => JSON.stringify(values.map(option.encode)),
    decode: (raw) => {
      const list: unknown = JSON.parse(raw);
      if (!Array.isArray(list)) throw new Error("A multi-select value is saved as a JSON list");
      return list.map((item) => (typeof item === "string" ? option.decode(item) : item)) as Array<V>;
    },
  };
};

/** Declares a Filter whose value is a non-empty list of its options. */
export const multiSelectFilter = <const Id extends string, const V extends SelectValue>(
  options: MultiSelectFilterOptions<Id, V>,
): Filter<Id, ReadonlyArray<V>> => {
  const resolved = optionsOf(options.options);
  // Keeps the options, once each, in the given order; an empty result is no value.
  const Selected = Schema.Array(Schema.declare((value): value is V => isOption(resolved, value)));
  const schema = Schema.Array(Schema.Unknown).pipe(
    Schema.decodeTo(Selected.check(Schema.isMinLength(1)), {
      decode: SchemaGetter.transform((list) => [...new Set(list)].filter((value) => isOption(resolved, value))),
      encode: SchemaGetter.passthrough(),
    }),
  );
  return defineFilter(
    {
      kind: "multiSelect",
      codec: listCodec(resolved),
      schema,
      options: resolved,
      showSavedWhileLoading: options.showSavedWhileLoading ?? false,
      settings: { options: options.options },
    },
    options,
  );
};
