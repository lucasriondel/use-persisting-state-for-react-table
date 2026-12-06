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
 * A saved string read while its Filter's options were not ready (loading, or
 * the async Resolver was rejected): kept as is, so storage keeps it, until
 * `savedValue` can check it against the options.
 */
class Pending {
  constructor(readonly raw: string) {}
}

/** Reads a saved string as the Filter's value, telling `onStale` when it is dropped or changed. */
const restore = <V>(filter: Filter<string, V>, raw: string, onStale?: () => void): V | undefined => {
  const value = readSaved(filter, raw);
  if (value === undefined || filter.codec.encode(value) !== raw) onStale?.();
  return value;
};

/**
 * The codec a Filter is saved through: the Filter's own codec, followed by its
 * parse step. A saved value that does not decode to a valid, non-empty value
 * throws, so the persistence package ignores it.
 *
 * `onStale` is told when the saved string no longer matches the Filter's value:
 * the value was dropped (not valid, e.g. no longer among the options) or
 * changed (e.g. a list that lost some items), so storage should be rewritten.
 *
 * While the Filter's options are not ready, a saved string is restored as a
 * pending value instead: read it with `savedValue`.
 */
export const storageCodec = <V>(filter: Filter<string, V>, onStale?: () => void): Codec<V> => ({
  encode: filter.codec.encode,
  decode: (raw) => {
    if (filter.status() !== "ready") return new Pending(raw) as V;
    const value = restore(filter, raw, onStale);
    if (value === undefined) throw new Error(`Invalid saved value for Filter "${filter.id}"`);
    return value;
  },
});

/**
 * The Filter's value from what `storageCodec` restored. A pending value is
 * checked once the options are ready (telling `onStale` as `storageCodec`
 * does); before that it is no value, or, when the Filter shows saved values
 * while loading, the value its codec reads, unchecked.
 */
export const savedValue = <V>(filter: Filter<string, V>, saved: unknown, onStale?: () => void): V | undefined => {
  if (!(saved instanceof Pending)) return saved as V | undefined;
  if (filter.status() === "ready") return restore(filter, saved.raw, onStale);
  if (!filter.showSavedWhileLoading) return undefined;
  try {
    return filter.codec.decode(saved.raw);
  } catch {
    return undefined;
  }
};
