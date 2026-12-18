import { Option } from "effect";
import * as React from "react";
import type { Codec, Codecs } from "./codec.ts";
import type { EntryStore } from "./store.ts";
import type { Defaults, PersistedStateActions } from "./types.ts";

// Kept here, not in codec.ts: codec.ts holds public types only, so the
// published type declarations never import Effect (ADR 0001).
const json: Codec<unknown> = {
  encode: (value) => JSON.stringify(value),
  decode: (raw) => JSON.parse(raw),
};

const codecFor = <T>(codecs: Codecs<T>, key: string): Codec<unknown> =>
  (codecs as Record<string, Codec<unknown> | undefined>)[key] ?? json;

/** Decodes a raw saved string, or none when the codec rejects it. */
const decode = (codec: Codec<unknown>, raw: string): Option.Option<unknown> => {
  try {
    return Option.some(codec.decode(raw));
  } catch {
    return Option.none();
  }
};

/** The codecs of a hook given none: one object, so the state stays stable across renders. */
export const noCodecs: Codecs<{}> = {};

type Config<T> = { readonly defaults: Defaults<T> | undefined; readonly codecs: Codecs<T> };

const resolveDefaults = <T>(defaults: Defaults<T> | undefined): Record<string, unknown> =>
  ({ ...(typeof defaults === "function" ? defaults() : defaults) }) as Record<string, unknown>;

const toState = <T>(entries: Readonly<Record<string, string>>, config: Config<T>): T => {
  const state = resolveDefaults(config.defaults);
  for (const [key, raw] of Object.entries(entries)) {
    const value = decode(codecFor(config.codecs, key), raw);
    if (Option.isSome(value)) state[key] = value.value;
  }
  return state as T;
};

/** The entry to store for a key: none when the value is unset or equal to its default. */
const toEntry = <T>(key: string, value: unknown, defaults: Record<string, unknown>, config: Config<T>) => {
  if (value === undefined) return undefined;
  const codec = codecFor(config.codecs, key);
  const encoded = codec.encode(value);
  const fallback = defaults[key];
  return fallback !== undefined && codec.encode(fallback) === encoded ? undefined : encoded;
};

/** Shared engine behind useUrlState and useLocalStorageState. */
export const usePersistedState = <T extends Record<string, unknown>, Snapshot>(
  store: EntryStore<Snapshot>,
  config: Config<T>,
): [T, PersistedStateActions<T>] => {
  const configRef = React.useRef(config);
  configRef.current = config;

  const snapshot = React.useSyncExternalStore(store.subscribe, store.getSnapshot, store.getServerSnapshot);
  const { defaults, codecs } = config;
  // Read again when the codecs or defaults change, not only the storage:
  // pass stable ones (declared outside the component, or memoized) to keep
  // the state stable across renders.
  const state = React.useMemo(() => toState(store.read(snapshot), { defaults, codecs }), [store, snapshot, defaults, codecs]);

  const actions = React.useMemo((): PersistedStateActions<T> => {
    const current = () => toState(store.read(store.getSnapshot()), configRef.current);

    const apply = (partial: Record<string, unknown>) => {
      const defaults = resolveDefaults(configRef.current.defaults);
      const changes: Record<string, string | undefined> = {};
      for (const [key, value] of Object.entries(partial)) {
        changes[key] = toEntry(key, value, defaults, configRef.current);
      }
      store.write(changes);
    };

    // Keys to reset when replacing the state: every stored key when the store
    // is the hook's own, only the declared ones when it is shared with others.
    const resettable = (): ReadonlyArray<string> => {
      const stored = Object.keys(store.read(store.getSnapshot()));
      if (store.shared !== true) return stored;
      const { defaults, codecs } = configRef.current;
      const declared = new Set([...Object.keys(resolveDefaults(defaults)), ...Object.keys(codecs)]);
      return stored.filter((key) => declared.has(key));
    };

    const replace = (next: Record<string, unknown>) => {
      apply({ ...Object.fromEntries(resettable().map((key) => [key, undefined])), ...next });
    };

    return {
      setState: (next) => replace(typeof next === "function" ? next(current()) : next),
      set: (key, value) => apply({ [key]: value }),
      patch: (partial) => apply(partial),
      remove: (...keys) => apply(Object.fromEntries(keys.map((key) => [key, undefined]))),
      clear: () => replace({}),
    };
  }, [store]);

  return [state, actions];
};
