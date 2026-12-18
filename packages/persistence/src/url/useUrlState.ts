import * as React from "react";
import type { Codecs } from "../codec.ts";
import type { Defaults, PersistedStateActions } from "../types.ts";
import { noCodecs, usePersistedState } from "../usePersistedState.ts";
import { type HistoryMode, urlStore } from "./urlStore.ts";

export type UrlStateOptions<T> = {
  /** Per-key codecs. Keys without one are saved as JSON. */
  codecs?: Codecs<T>;
  /** Prefix for the search params, which are then named `${namespace}.${key}`. */
  namespace?: string;
  /** Whether a write replaces the current history entry (default) or pushes a new one. */
  history?: HistoryMode;
};

/**
 * State kept in the URL's search params, one param per key. Every instance
 * reading the same params stays in sync, including on back/forward navigation.
 */
export function useUrlState<T extends Record<string, unknown>>(
  defaults?: Defaults<T>,
  options: UrlStateOptions<T> = {},
): [T, PersistedStateActions<T>] {
  const { codecs = noCodecs, namespace, history = "replace" } = options;
  const store = React.useMemo(() => urlStore(namespace, history), [namespace, history]);
  return usePersistedState<T, string>(store, { defaults, codecs });
}
