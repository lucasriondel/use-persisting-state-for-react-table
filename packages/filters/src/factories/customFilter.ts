import type { Codec } from "@upsrt/persistence";
import { Schema } from "effect";
import { defineFilter } from "../defineFilter.ts";
import type { Filter, FilterOptions } from "../filter.ts";

export interface CustomFilterOptions<Id extends string, V> extends FilterOptions<Id, V> {
  /** Saves the value and restores it. Required: a custom Filter has no built-in codec. */
  readonly codec: Codec<V>;
}

/** A custom Filter only knows its value from its codec: any value but `undefined` and `null` is kept. */
const notEmpty = <V>() => Schema.declare((value: unknown): value is V => value !== undefined && value !== null);

/**
 * Declares a Filter of any value type, saved through the codec it is given.
 * Its value type is the codec's: `customFilter({ id, codec })` with a
 * `Codec<V>` holds a `V`. Validate saved values in `codec.decode` by throwing.
 */
export const customFilter = <const Id extends string, V>(options: CustomFilterOptions<Id, V>): Filter<Id, V> => {
  if (options.codec === undefined) throw new Error(`customFilter "${options.id}" needs a codec`);
  return defineFilter({ kind: "custom", codec: options.codec, schema: notEmpty<V>() }, options);
};
