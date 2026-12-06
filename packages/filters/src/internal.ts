// Helpers shared by the adapter, kept off the public API: the published
// package only re-exports `@upsrt/filters`, never this entry.
import type { Codec } from "@upsrt/persistence";
import type { Filter } from "./filter.ts";

const readSaved = <V>(filter: Filter<string, V>, raw: string): V | undefined => {
  try {
    return filter.parse(filter.codec.decode(raw));
  } catch {
    return undefined;
  }
};

/**
 * The codec a Filter is saved through: the Filter's own codec, followed by its
 * parse step. A saved value that does not decode to a valid, non-empty value
 * throws, so the persistence package ignores it.
 *
 * `onStale` is told when the saved string no longer matches the Filter's value:
 * the value was dropped (not valid, e.g. no longer among the options) or
 * changed (e.g. a list that lost some items), so storage should be rewritten.
 */
export const storageCodec = <V>(filter: Filter<string, V>, onStale?: () => void): Codec<V> => ({
  encode: filter.codec.encode,
  decode: (raw) => {
    const value = readSaved(filter, raw);
    if (value === undefined) {
      onStale?.();
      throw new Error(`Invalid saved value for Filter "${filter.id}"`);
    }
    if (filter.codec.encode(value) !== raw) onStale?.();
    return value;
  },
});
