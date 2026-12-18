// How a factory builds its Filter. Kept apart from the Filter types in
// `filter.ts`: this module uses Effect, which stays out of the public types
// (ADR 0001).
import type { Codec } from "@upsrt/persistence";
import { Option, Schema } from "effect";
import type { Filter, FilterKind, FilterOptions } from "./filter.ts";
import type { ResolvedOptions, ResolverOptions } from "./resolver.ts";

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
   * for the Filter's `signature`. Functions in it stand for their source code;
   * the values they read from outside come from the user's `deps`.
   */
  readonly settings?: unknown;
}

/**
 * Plain data for a signature: a function stands for its source code, not its
 * identity, so an inline function rebuilt every render keeps the signature.
 * What its closure reads is not seen: the user lists it in `deps`.
 */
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
    ...(definition.options === undefined ? {} : { options: definition.options.current }),
    showSavedWhileLoading,
    signature: toSignature([
      definition.kind,
      options.id,
      columnId,
      options.storage ?? null,
      showSavedWhileLoading,
      codec,
      definition.settings ?? null,
      options.deps ?? null,
    ]),
  };
};
