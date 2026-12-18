/** Defaults for a persisted state: an object, or a function returning one. */
export type Defaults<T> = Partial<T> | (() => Partial<T>);

/**
 * Updates a persisted state. A key set to `undefined` or to its default is
 * removed from storage, so the storage only holds values that differ from the
 * defaults.
 */
export type PersistedStateActions<T> = {
  /**
   * Replaces the whole state. Keys missing from the new state fall back to
   * their defaults. Without a namespace, URL state only resets the keys it
   * declares (a default or a codec), so other search params are kept.
   */
  setState: (next: T | ((previous: T) => T)) => void;
  /** Sets one key. */
  set: <K extends keyof T>(key: K, value: T[K] | undefined) => void;
  /** Sets several keys, leaving the others unchanged. */
  patch: (partial: Partial<T>) => void;
  /** Resets keys to their defaults. */
  remove: (...keys: Array<keyof T>) => void;
  /**
   * Resets every key to its default. Without a namespace, URL state only
   * resets the keys it declares (a default or a codec).
   */
  clear: () => void;
};
