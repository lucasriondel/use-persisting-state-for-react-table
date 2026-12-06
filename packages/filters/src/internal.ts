// Helpers shared by the adapter, kept off the public API: the published
// package only re-exports `@upsrt/filters`, never this entry.
import type { Codec } from "@upsrt/persistence";
import type { Filter } from "./filter.ts";

/** The value type a Filter holds. */
export type FilterValue<F> = F extends Filter<string, infer V> ? V : never;

/**
 * The codec a Filter is saved through: the Filter's own codec, followed by its
 * parse step. A saved value that does not decode to a valid, non-empty value
 * throws, so the persistence package ignores it.
 */
export const storageCodec = <V>(filter: Filter<string, V>): Codec<V> => ({
  encode: filter.codec.encode,
  decode: (raw) => {
    const value = filter.parse(filter.codec.decode(raw));
    if (value === undefined) throw new Error(`Invalid saved value for Filter "${filter.id}"`);
    return value;
  },
});
