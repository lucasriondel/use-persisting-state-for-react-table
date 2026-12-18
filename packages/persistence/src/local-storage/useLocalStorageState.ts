import * as React from "react";
import type { Codecs } from "../codec.ts";
import type { Defaults, PersistedStateActions } from "../types.ts";
import { noCodecs, usePersistedState } from "../usePersistedState.ts";
import { localStorageStore } from "./localStorageStore.ts";

export type LocalStorageStateOptions<T> = {
  /** The local storage key the whole state is saved under. */
  key: string;
  /** Per-key codecs. Keys without one are saved as JSON. */
  codecs?: Codecs<T>;
};

/**
 * State kept in local storage under one key. Every instance on the same key
 * stays in sync, in this tab and in other tabs.
 */
export function useLocalStorageState<T extends Record<string, unknown>>(
  defaults: Defaults<T> | undefined,
  options: LocalStorageStateOptions<T>,
): [T, PersistedStateActions<T>] {
  const { key, codecs = noCodecs } = options;
  const store = React.useMemo(() => localStorageStore(key), [key]);
  return usePersistedState<T, string | null>(store, { defaults, codecs });
}
