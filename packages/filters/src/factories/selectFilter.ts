import type { Codec } from "@upsrt/persistence";
import { Schema } from "effect";
import { defineFilter, type Filter, type FilterOptions } from "../filter.ts";
import { optionsOf, type Resolver, type ResolverOptions } from "../resolver.ts";
import { isOption, optionCodec, type SelectValue } from "./selectOption.ts";

export type { SelectValue } from "./selectOption.ts";

export interface SelectFilterOptions<Id extends string, V extends SelectValue>
  extends FilterOptions<Id, V>,
    ResolverOptions {
  /** The values the user can pick from. */
  readonly options: Resolver<V>;
}

/** Declares a Filter whose value is one of its options. */
export const selectFilter = <const Id extends string, const V extends SelectValue>(
  options: SelectFilterOptions<Id, V>,
): Filter<Id, V> => {
  const resolved = optionsOf(options.options);
  const codec = optionCodec(resolved) as Codec<V>;
  const schema = Schema.declare((value): value is V => isOption(resolved, value));
  return defineFilter(
    {
      kind: "select",
      codec,
      schema,
      options: resolved,
      showSavedWhileLoading: options.showSavedWhileLoading ?? false,
      settings: { options: options.options },
    },
    options,
  );
};
