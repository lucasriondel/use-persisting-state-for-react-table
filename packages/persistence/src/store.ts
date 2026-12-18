/**
 * A place that keeps string entries (the URL's search params, one local
 * storage key) and tells subscribers when they change. Snapshots must be
 * stable values (compared with Object.is) for useSyncExternalStore.
 */
export interface EntryStore<Snapshot> {
  readonly subscribe: (listener: () => void) => () => void;
  readonly getSnapshot: () => Snapshot;
  readonly getServerSnapshot: () => Snapshot;
  /** The entries held in a snapshot. */
  readonly read: (snapshot: Snapshot) => Readonly<Record<string, string>>;
  /** Sets entries; `undefined` deletes one. Notifies subscribers. */
  readonly write: (changes: Readonly<Record<string, string | undefined>>) => void;
  /**
   * Whether the store also holds entries the hook does not own, such as the
   * URL's search params without a namespace. Replacing or clearing the state
   * then only deletes the keys the hook declares (a default or a codec).
   */
  readonly shared?: boolean;
}
