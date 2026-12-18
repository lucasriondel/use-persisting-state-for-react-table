import type { Codec } from "@upsrt/persistence";
import type { FilterStatus } from "./resolver.ts";

/** Where a Filter's value is saved: the URL's search params, or local storage. */
export type StorageTarget = "url" | "localStorage";

/** Which factory declared a Filter: one kind per Filter factory. */
export type FilterKind =
  | "text"
  | "select"
  | "multiSelect"
  | "numeric"
  | "numericRange"
  | "date"
  | "dateRange"
  | "boolean"
  | "custom";

/**
 * One declared Filter: what a Filter factory returns. Plain data, table- and
 * React-agnostic; the adapter reads it to drive the table and Persistence.
 */
export interface Filter<Id extends string = string, V = unknown> {
  /** Which factory declared it, e.g. `"text"`. */
  readonly kind: FilterKind;
  /** Names the Filter, and the key its value is saved under. */
  readonly id: Id;
  /** The table column this Filter drives. Defaults to `id`. */
  readonly columnId: string;
  /** Turns the value into the string saved in storage, and back. */
  readonly codec: Codec<V>;
  /** Where the value is saved. `undefined` follows the filter list's default. */
  readonly storage: StorageTarget | undefined;
  /**
   * Checks a value coming from the table or from storage: returns it as the
   * Filter's value, or `undefined` when it is empty or not valid.
   */
  readonly parse: (value: unknown) => V | undefined;
  /**
   * Where the Filter's options stand: always `"ready"` unless an async
   * Resolver supplies them. The first call calls the Resolver.
   */
  readonly status: () => FilterStatus;
  /** Settles (never rejects) once `status()` is no longer `"loading"`. */
  readonly settled: () => Promise<void>;
  /**
   * The options right now, when a Resolver supplies them: none while an async
   * Resolver loads or after it failed. A sync function Resolver is called again.
   */
  readonly options?: () => ReadonlyArray<unknown>;
  /** Whether saved values are shown before the options load, unchecked. */
  readonly showSavedWhileLoading: boolean;
  /**
   * Sums up how the Filter was declared: its id, column, storage, codec and
   * factory settings (bounds, options). Two Filters with the same signature
   * behave the same, so the adapter keeps the first one. Functions (codecs,
   * Resolvers) are compared by their source code, not by reference, so an
   * inline async Resolver is not called again every render; the values they
   * read from outside are compared through the `deps` option.
   */
  readonly signature: string;
}

/** Any Filter, whatever its id and value type: the element type of a filter list. */
// `any`, not `unknown`: a Filter's codec takes its value as a parameter.
export type AnyFilter = Filter<string, any>;

/** The value type a Filter holds, e.g. `FilterValue<typeof nameFilter>` is `string`. */
export type FilterValue<F extends AnyFilter> = F extends Filter<string, infer V> ? V : never;

/** Options every Filter factory accepts. */
export interface FilterOptions<Id extends string, V> {
  /** Names the Filter, and the key its value is saved under. */
  readonly id: Id;
  /** The column this Filter drives, when it is not the column named `id`. */
  readonly column?: string;
  /** Replaces the factory's built-in codec. */
  readonly codec?: Codec<V>;
  /** Where the value is saved, overriding the filter list's default. */
  readonly storage?: StorageTarget;
  /**
   * The values the Filter's functions (Resolver, codec) read from outside,
   * e.g. `[teamId]` for `options: () => fetchUsers(teamId)`. Functions are
   * compared by their source code, so an inline function reading a variable
   * that changes is not seen as changed: list that variable here, and a
   * change to it builds the Filter anew (an async Resolver is called again,
   * saved values are checked against the new options). Compared as JSON.
   */
  readonly deps?: ReadonlyArray<unknown>;
}
