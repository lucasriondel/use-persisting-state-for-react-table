/**
 * What supplies a Filter's options: a static list, a sync function returning
 * the list, or an async function resolving to it. A sync function is called
 * each time the options are needed, so it can return a list that changes over
 * time. An async function is called once, the first time the options are
 * needed, and makes its Filter async: the Filter is loading until the promise
 * settles.
 */
export type Resolver<T> = ReadonlyArray<T> | (() => ReadonlyArray<T>) | (() => PromiseLike<ReadonlyArray<T>>);

/**
 * Where a Filter's options stand: `"ready"` unless an async Resolver is still
 * loading (`"loading"`) or was rejected (`"error"`, the Filter then has no
 * options).
 */
export type FilterStatus = "ready" | "loading" | "error";

/** Options every Filter factory taking a Resolver accepts. */
export interface ResolverOptions {
  /**
   * Shows saved values before an async Resolver's options load, without
   * checking them against the options. Off by default: saved values wait for
   * the options, then those not among them are dropped.
   */
  readonly showSavedWhileLoading?: boolean;
}

/** A Resolver's options, called for and tracked lazily. */
export interface ResolvedOptions<T> {
  /** The options right now: none while an async Resolver loads or after it failed. */
  readonly current: () => ReadonlyArray<T>;
  readonly status: () => FilterStatus;
  /** Settles (never rejects) once the status is no longer `"loading"`. */
  readonly settled: () => Promise<void>;
}

type State<T> =
  | { readonly kind: "unknown" }
  | { readonly kind: "sync"; readonly first: ReadonlyArray<T> | undefined }
  | { readonly kind: "loading"; readonly done: Promise<void> }
  | { readonly kind: "loaded"; readonly options: ReadonlyArray<T> }
  | { readonly kind: "error" };

const none: ReadonlyArray<never> = [];

const isPromiseLike = <T>(value: ReadonlyArray<T> | PromiseLike<ReadonlyArray<T>>): value is PromiseLike<ReadonlyArray<T>> =>
  typeof (value as Partial<PromiseLike<unknown>>).then === "function";

/**
 * Tracks a Resolver's options. A function Resolver is detected as sync or
 * async on its first call, made the first time the options or status are read.
 */
export const optionsOf = <T>(resolver: Resolver<T>): ResolvedOptions<T> => {
  if (typeof resolver !== "function") {
    return { current: () => resolver, status: () => "ready", settled: () => Promise.resolve() };
  }
  let state: State<T> = { kind: "unknown" };

  const detect = (): State<T> => {
    if (state.kind !== "unknown") return state;
    const result = resolver();
    if (!isPromiseLike(result)) return (state = { kind: "sync", first: result });
    const done = Promise.resolve(result).then(
      (options) => {
        state = { kind: "loaded", options };
      },
      () => {
        state = { kind: "error" };
      },
    );
    return (state = { kind: "loading", done });
  };

  return {
    current: () => {
      const current = detect();
      switch (current.kind) {
        case "sync": {
          // The detecting call's result is used once, then the function is called each time.
          const { first } = current;
          if (first === undefined) return resolver() as ReadonlyArray<T>;
          state = { kind: "sync", first: undefined };
          return first;
        }
        case "loaded":
          return current.options;
        default:
          return none;
      }
    },
    status: () => {
      const current = detect();
      return current.kind === "loading" ? "loading" : current.kind === "error" ? "error" : "ready";
    },
    settled: () => {
      const current = detect();
      return current.kind === "loading" ? current.done : Promise.resolve();
    },
  };
};
