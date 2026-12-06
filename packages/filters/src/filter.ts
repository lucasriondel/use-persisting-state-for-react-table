import type { Codec } from "@upsrt/persistence";
import { Option, Schema } from "effect";
import type { FilterStatus, ResolvedOptions, ResolverOptions } from "./resolver.ts";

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
  /** Whether saved values are shown before the options load, unchecked. */
  readonly showSavedWhileLoading: boolean;
  /**
   * Sums up how the Filter was declared: its id, column, storage, codec and
   * factory settings (bounds, options). Two Filters with the same signature
   * behave the same, so the adapter keeps the first one. Functions (codecs,
   * Resolvers) are compared by their source code.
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
}

/** What a factory knows about its Filter type. */
export interface FilterDefinition<V> {
  readonly kind: FilterKind;
  /** The codec used when the user does not pass one. */
  readonly codec: Codec<V>;
  /** Accepts the non-empty values of this Filter type. Internal: never in the public API. */
  readonly schema: Schema.Decoder<V>;
  /** The options `schema` checks against, when the Filter has a Resolver. */
  readonly options?: ResolvedOptions<unknown>;
  /**
   * What else the factory's options set (bounds, the Resolver), as plain data
   * for the Filter's `signature`. Functions in it stand for their source code.
   */
  readonly settings?: unknown;
}

/** Plain data for a signature: a function stands for its source code. */
const toSignature = (parts: ReadonlyArray<unknown>): string =>
  JSON.stringify(parts, (_key, value: unknown) => (typeof value === "function" ? String(value) : value));

/** Builds a Filter from its type's definition and the user's options. */
export const defineFilter = <Id extends string, V>(
  definition: FilterDefinition<V>,
  // A factory taking a Resolver passes its `ResolverOptions` along too.
  options: FilterOptions<Id, V> & ResolverOptions,
): Filter<Id, V> => {
  const columnId = options.column ?? options.id;
  const codec = options.codec ?? definition.codec;
  const showSavedWhileLoading = options.showSavedWhileLoading ?? false;
  return {
    kind: definition.kind,
    id: options.id,
    columnId,
    codec,
    storage: options.storage,
    parse: (value) => Option.getOrUndefined(Schema.decodeUnknownOption(definition.schema)(value)),
    status: definition.options?.status ?? (() => "ready"),
    settled: definition.options?.settled ?? (() => Promise.resolve()),
    showSavedWhileLoading,
    signature: toSignature([
      definition.kind,
      options.id,
      columnId,
      options.storage ?? null,
      showSavedWhileLoading,
      codec,
      definition.settings ?? null,
    ]),
  };
};
