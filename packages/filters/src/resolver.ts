/**
 * What supplies a Filter's options: a static list, or a function returning
 * the list. A function is called each time the options are needed, so it can
 * return a list that changes over time.
 */
// Async Resolvers (#10) extend this type with `() => Promise<ReadonlyArray<T>>`
// and `resolveOptions` with promise detection; factories only call
// `resolveOptions`, so they need no change.
export type Resolver<T> = ReadonlyArray<T> | (() => ReadonlyArray<T>);

/** The options a Resolver supplies right now. */
export const resolveOptions = <T>(resolver: Resolver<T>): ReadonlyArray<T> =>
  typeof resolver === "function" ? resolver() : resolver;
