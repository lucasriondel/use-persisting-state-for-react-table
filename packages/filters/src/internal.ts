// Helpers shared by the adapter, kept off the public API: the published
// package only re-exports `@upsrt/filters`, never this entry.
import type { Codec } from "@upsrt/persistence";
import type { Filter } from "./filter.ts";

/**
 * A string read from storage, as saved: `restore` turns it into the Filter's
 * value. Kept as is until then, so storage keeps it while the Filter's options
 * are not ready.
 */
export class SavedString {
  constructor(readonly raw: string) {}
}

/** What a Filter makes of the string saved for it. */
export interface Restored<V> {
  /** The Filter's value: `undefined` when none was saved, or it was not valid. */
  readonly value: V | undefined;
  /**
   * The saved string no longer matches `value`: the value was dropped (not
   * valid, e.g. no longer among the options) or changed (e.g. a list that lost
   * some items), so storage should be rewritten.
   */
  readonly stale: boolean;
}

/** The value the Filter's codec reads from a saved string, or `undefined` when its `decode` throws. */
const decode = <V>(filter: Filter<string, V>, raw: string): V | undefined => {
  try {
    return filter.codec.decode(raw);
  } catch {
    return undefined;
  }
};

/**
 * The codec a Filter is saved through. It encodes the Filter's values through
 * the Filter's codec, and a `SavedString` as it was saved. It never decodes a
 * saved string itself, nor throws: it hands it over as a `SavedString`, for
 * `restore` to read.
 */
export const storageCodec = <V>(filter: Filter<string, V>): Codec<V | SavedString> => ({
  encode: (value) => (value instanceof SavedString ? value.raw : filter.codec.encode(value)),
  decode: (raw) => new SavedString(raw),
});

/**
 * The Filter's value from what `storageCodec` restored (a `SavedString`, or
 * `undefined` when nothing is saved). The saved string is read through the
 * Filter's codec and checked by its `parse` step. While the options are not
 * ready, it is left unchecked and never stale: no value, or, when the Filter
 * shows saved values while loading, the value its codec reads. While a
 * Resolver supplies no options (e.g. a sync function returning `[]` until its
 * data arrives), the value is not applied but never stale either, so storage
 * keeps it until there are options to check it against.
 */
export const restore = <V>(filter: Filter<string, V>, saved: unknown): Restored<V> => {
  if (!(saved instanceof SavedString)) return { value: undefined, stale: false };
  if (filter.status() !== "ready") {
    return { value: filter.showSavedWhileLoading ? decode(filter, saved.raw) : undefined, stale: false };
  }
  const value = filter.parse(decode(filter, saved.raw));
  if (value === undefined && filter.options?.().length === 0) return { value, stale: false };
  return { value, stale: value === undefined || filter.codec.encode(value) !== saved.raw };
};
