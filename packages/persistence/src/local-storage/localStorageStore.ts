import { Option, Schema } from "effect";
import type { EntryStore } from "../store.ts";

// One local storage key as an external store for React's useSyncExternalStore.
// The entries are saved together as a JSON object of strings. Hooks on the
// same key in this tab are notified by the store itself; other tabs are
// followed through the `storage` event. When local storage cannot be used
// (disabled, full, private mode), entries live in memory for this page.

const Entries = Schema.fromJsonString(Schema.Record(Schema.String, Schema.String));
const decodeEntries = Schema.decodeUnknownOption(Entries);

const memory = new Map<string, string>();
const listeners = new Map<string, Set<() => void>>();

const notify = (key: string) => {
  for (const listener of listeners.get(key) ?? []) listener();
};

const readRaw = (key: string): string | null => {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return memory.get(key) ?? null;
  }
};

const writeRaw = (key: string, raw: string | null) => {
  try {
    if (raw === null) window.localStorage.removeItem(key);
    else window.localStorage.setItem(key, raw);
  } catch {
    if (raw === null) memory.delete(key);
    else memory.set(key, raw);
  }
};

const onStorage = (event: StorageEvent) => {
  if (event.key === null) for (const key of listeners.keys()) notify(key);
  else notify(event.key);
};

const subscribe = (key: string, listener: () => void): (() => void) => {
  if (listeners.size === 0) window.addEventListener("storage", onStorage);
  const keyListeners = listeners.get(key) ?? new Set();
  keyListeners.add(listener);
  listeners.set(key, keyListeners);
  return () => {
    keyListeners.delete(listener);
    if (keyListeners.size === 0) listeners.delete(key);
    if (listeners.size === 0) window.removeEventListener("storage", onStorage);
  };
};

const read = (raw: string | null): Readonly<Record<string, string>> =>
  raw === null ? {} : Option.getOrElse(decodeEntries(raw), () => ({}));

/** One local storage key, holding a JSON object of entries, as an entry store. */
export const localStorageStore = (key: string): EntryStore<string | null> => ({
  subscribe: (listener) => subscribe(key, listener),
  getSnapshot: () => readRaw(key),
  getServerSnapshot: () => null,
  read,
  write: (changes) => {
    const entries: Record<string, string> = { ...read(readRaw(key)) };
    for (const [name, value] of Object.entries(changes)) {
      if (value === undefined) delete entries[name];
      else entries[name] = value;
    }
    const raw = Object.keys(entries).length === 0 ? null : JSON.stringify(entries);
    if (raw === readRaw(key)) return;
    writeRaw(key, raw);
    notify(key);
  },
});
