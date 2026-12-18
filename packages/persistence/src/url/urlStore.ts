import type { EntryStore } from "../store.ts";

// The URL as an external store for React's useSyncExternalStore. Every store
// reads the same search string, so writes from one hook, history navigation
// (back/forward) and writes from other code all reach every reader.

const listeners = new Set<() => void>();

const notify = () => {
  for (const listener of listeners) listener();
};

const subscribe = (listener: () => void): (() => void) => {
  listeners.add(listener);
  if (listeners.size === 1) window.addEventListener("popstate", notify);
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) window.removeEventListener("popstate", notify);
  };
};

export type HistoryMode = "replace" | "push";

/** The search params of one namespace (all params without one) as an entry store. */
export const urlStore = (namespace: string | undefined, history: HistoryMode): EntryStore<string> => {
  const prefix = namespace === undefined ? "" : `${namespace}.`;

  return {
    shared: namespace === undefined,
    subscribe,
    getSnapshot: () => window.location.search,
    getServerSnapshot: () => "",
    read: (search) => {
      const entries: Record<string, string> = {};
      for (const [name, value] of new URLSearchParams(search)) {
        if (name.startsWith(prefix)) entries[name.slice(prefix.length)] = value;
      }
      return entries;
    },
    write: (changes) => {
      const url = new URL(window.location.href);
      for (const [key, value] of Object.entries(changes)) {
        if (value === undefined) url.searchParams.delete(prefix + key);
        else url.searchParams.set(prefix + key, value);
      }
      if (url.search === window.location.search) return;
      if (history === "push") window.history.pushState(window.history.state, "", url);
      else window.history.replaceState(window.history.state, "", url);
      notify();
    },
  };
};
