import type { Codec } from "@upsrt/persistence";
import { Schema } from "effect";
import { defineFilter, type Filter, type FilterOptions } from "../filter.ts";
import { type Resolver, resolveOptions } from "../resolver.ts";

/** A value a select Filter can hold: one of its options. */
export type SelectValue = string | number;

export interface SelectFilterOptions<Id extends string, V extends SelectValue> extends FilterOptions<Id, V> {
  /** The values the user can pick from. */
  readonly options: Resolver<V>;
}

/** Is `value` one of the options the Resolver supplies right now? */
export const isOption = <V>(resolver: Resolver<V>, value: unknown): value is V =>
  resolveOptions(resolver).includes(value as V);

/**
 * Saves an option as its string form, and restores it as the option with that
 * string form, so a number option comes back as a number and a string option
 * that looks like a number stays a string.
 */
export const optionCodec = <V extends SelectValue>(resolver: Resolver<V>) => ({
  encode: (value: V): string => String(value),
  decode: (raw: string): V | string => resolveOptions(resolver).find((option) => String(option) === raw) ?? raw,
});

/** Declares a Filter whose value is one of its options. */
export const selectFilter = <const Id extends string, const V extends SelectValue>(
  options: SelectFilterOptions<Id, V>,
): Filter<Id, V> => {
  const resolver = options.options;
  const codec = optionCodec(resolver) as Codec<V>;
  const schema = Schema.declare((value): value is V => isOption(resolver, value));
  return defineFilter({ kind: "select", codec, schema }, options);
};
