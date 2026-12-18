import { Option, Schema } from "effect";
import type { EntryStore } from "../store.ts";

// One local storage key as an external store for React's useSyncExternalStore.
// The entries are saved together as a JSON object of strings. Hooks on the
// same key in this tab are notified by the store itself; other tabs are
// followed through the `storage` event. When local storage cannot be used
// (disabled, full, private mode), entries live in memory for this page.
// Values under the key that are not strings (written by older versions or
// other code) are not readable as entries but are kept on write.

const Saved = Schema.fromJsonString(Schema.Record(Schema.String, Schema.Unknown));
const decodeSaved = Schema.decodeUnknownOption(Saved);

const memory = new Map<string, string | null>();
// Keys whose last write failed in local storage: they are read from memory
// until a later write to local storage succeeds.
const inMemory = new Set<string>();
const listeners = new Map<string, Set<() => void>>();

const notify = (key: string) => {
  for (const listener of listeners.get(key) ?? []) listener();
};

const readRaw = (key: string): string | null => {
  if (inMemory.has(key)) return memory.get(key) ?? null;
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
    inMemory.delete(key);
    memory.delete(key);
  } catch {
    inMemory.add(key);
    memory.set(key, raw);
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

/** Everything saved under the key, whatever the type of each value. */
const saved = (raw: string | null): Readonly<Record<string, unknown>> =>
  raw === null ? {} : Option.getOrElse(decodeSaved(raw), () => ({}));

const read = (raw: string | null): Readonly<Record<string, string>> => {
  const entries: Record<string, string> = {};
  for (const [name, value] of Object.entries(saved(raw))) {
    if (typeof value === "string") entries[name] = value;
  }
  return entries;
};

/** One local storage key, holding a JSON object of entries, as an entry store. */
export const localStorageStore = (key: string): EntryStore<string | null> => ({
  subscribe: (listener) => subscribe(key, listener),
  getSnapshot: () => readRaw(key),
  getServerSnapshot: () => null,
  read,
  write: (changes) => {
    const entries: Record<string, unknown> = { ...saved(readRaw(key)) };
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
