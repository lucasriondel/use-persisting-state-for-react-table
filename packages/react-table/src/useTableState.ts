import { type ColumnFiltersState, functionalUpdate, type OnChangeFn } from "@tanstack/react-table";
import type { AnyFilter, FilterStatus, StorageTarget } from "@upsrt/filters";
import { type Restored, restore, storageCodec } from "@upsrt/filters/internal";
import { type Codecs, type PersistedStateActions, useLocalStorageState, useUrlState } from "@upsrt/persistence";
import * as React from "react";

export interface TableStateOptions<Filters extends ReadonlyArray<AnyFilter>> {
  /** The Filters, each declared by a Filter factory such as `textFilter`. */
  readonly filters?: Filters;
  /** Where Filters are saved unless a Filter sets its own `storage`. Defaults to `"url"`. */
  readonly storage?: StorageTarget;
  /** Prefix for the search params, which are then named `${urlNamespace}.${filterId}`. */
  readonly urlNamespace?: string;
  /** The local storage key that Filters saved in local storage share. Defaults to `"data-table"`. */
  readonly localStorageKey?: string;
}

/** Where each Filter's options stand, by Filter id. */
export type FilterStatuses<Filters extends ReadonlyArray<AnyFilter>> = {
  readonly [F in Filters[number] as F["id"]]: FilterStatus;
};

/** Spread into `useTable` options: controlled state and its change handlers. */
export interface TableState<Filters extends ReadonlyArray<AnyFilter> = ReadonlyArray<AnyFilter>> {
  readonly state: { readonly columnFilters: ColumnFiltersState };
  readonly onColumnFiltersChange: OnChangeFn<ColumnFiltersState>;
  /**
   * Where each Filter's options stand: `"loading"` while its async Resolver
   * loads, `"error"` once it was rejected, `"ready"` otherwise.
   */
  readonly filterStatus: FilterStatuses<Filters>;
}

type Saved = Record<string, unknown>;

const noFilters: ReadonlyArray<AnyFilter> = [];

/**
 * The Filters, each kept from an earlier render while its signature does not
 * change, so a list declared inline neither rebuilds the state nor calls an
 * async Resolver again every render, yet follows a change to its settings.
 */
const useStableFilters = (filters: ReadonlyArray<AnyFilter>): ReadonlyArray<AnyFilter> => {
  const committed = React.useRef(filters);
  const kept = new Map(committed.current.map((filter) => [filter.id, filter]));
  const next = filters.map((filter) => {
    const previous = kept.get(filter.id);
    return previous?.signature === filter.signature ? previous : filter;
  });
  const unchanged = next.length === committed.current.length && next.every((filter, index) => filter === committed.current[index]);
  const stable = unchanged ? committed.current : next;
  React.useEffect(() => {
    committed.current = stable;
  }, [stable]);
  return stable;
};

/** The storage codecs of the given Filters, by Filter id. */
const codecsOf = (filters: ReadonlyArray<AnyFilter>): Codecs<Saved> =>
  Object.fromEntries(filters.map((filter) => [filter.id, storageCodec(filter)])) as Codecs<Saved>;

const valueOf = (state: ColumnFiltersState, filter: AnyFilter): unknown =>
  state.find((entry) => entry.id === filter.columnId)?.value;

/** Whether a value set on a column holds nothing: no value, a blank string or an empty list. */
const isEmpty = (value: unknown): boolean =>
  value === undefined || value === null || value === "" || (Array.isArray(value) && value.length === 0);

/**
 * The value to save for a Filter whose options are not ready: its `parse` step
 * would check it against no options and drop it, so it is saved unchecked, and
 * checked once the options load. A value its codec cannot save is dropped.
 */
const uncheckedValue = (filter: AnyFilter, value: unknown): unknown => {
  if (isEmpty(value)) return undefined;
  try {
    filter.codec.encode(value);
    return value;
  } catch {
    return undefined;
  }
};

/**
 * The values of the given Filters, read from the next column filters. A Filter
 * whose options are not ready cannot check its value: it is left out, so its
 * saved value stays as is, unless this change touches it, and is then saved
 * unchecked.
 */
const valuesOf = (filters: ReadonlyArray<AnyFilter>, previous: ColumnFiltersState, next: ColumnFiltersState): Saved =>
  Object.fromEntries(
    filters.flatMap((filter) => {
      const value = valueOf(next, filter);
      if (filter.status() === "ready") return [[filter.id, filter.parse(value)]];
      return value === valueOf(previous, filter) ? [] : [[filter.id, uncheckedValue(filter, value)]];
    }),
  );

/**
 * A key that changes only when what the Filters make of their saved strings
 * changes: each Filter's value, as its codec saves it, and whether it is stale.
 */
const restoredKey = (restored: Readonly<Record<string, Restored<unknown>>>, filters: ReadonlyArray<AnyFilter>): string =>
  JSON.stringify(
    filters.map((filter) => {
      const entry = restored[filter.id];
      if (entry === undefined || entry.value === undefined) return [filter.id, entry?.stale ?? false, null];
      try {
        return [filter.id, entry.stale, filter.codec.encode(entry.value)];
      } catch {
        return [filter.id, entry.stale, entry.value];
      }
    }),
  );

/**
 * Each Filter's status, re-read when an async Resolver settles. Reading a
 * status the first time calls the Filter's Resolver, during render: that call
 * is made once per Filter and its result kept by the Filter, so reading again
 * (in a render React discards, then in the next one) calls nothing more.
 */
const useFilterStatuses = (filters: ReadonlyArray<AnyFilter>): Readonly<Record<string, FilterStatus>> => {
  const [, rerender] = React.useReducer((count: number) => count + 1, 0);
  const statuses = filters.map((filter) => [filter.id, filter.status()] as const);
  const signature = JSON.stringify(statuses);
  React.useEffect(() => {
    let mounted = true;
    // Waits on each Filter rendered as loading, even when its Resolver settled
    // since that render: `settled()` then resolves at once, and the re-render
    // reads the new status.
    filters.forEach((filter, index) => {
      if (statuses[index]?.[1] === "loading") void filter.settled().then(() => mounted && rerender());
    });
    return () => {
      mounted = false;
    };
  }, [filters, signature]);
  // Kept stable while no status changes.
  return React.useMemo(() => Object.fromEntries(statuses), [signature]);
};

const targets: ReadonlyArray<StorageTarget> = ["url", "localStorage"];

/** One of each per storage target. */
type ByTarget<T> = { readonly [Target in StorageTarget]: T };

/** Patches each storage target with the entries `entriesOf` gives for its Filters, when there are any. */
const patchEach = (
  storages: ByTarget<PersistedStateActions<Saved>>,
  groups: ByTarget<ReadonlyArray<AnyFilter>>,
  entriesOf: (filters: ReadonlyArray<AnyFilter>) => Saved,
): void => {
  for (const target of targets) {
    const entries = entriesOf(groups[target]);
    if (Object.keys(entries).length > 0) storages[target].patch(entries);
  }
};

/**
 * Persisting state for a TanStack Table v9 instance. Each Filter drives the
 * column filter of its linked column and is saved under its id, in the URL or
 * in local storage: its own `storage`, else the list's `storage`, else the URL.
 * Column filters of columns without a Filter are kept in memory only.
 */
export function useTableState<const Filters extends ReadonlyArray<AnyFilter> = []>(
  options: TableStateOptions<Filters>,
): TableState<Filters> {
  const filters = useStableFilters(options.filters ?? noFilters);
  const filterStatus = useFilterStatuses(filters);
  const { storage: defaultTarget = "url", urlNamespace, localStorageKey = "data-table" } = options;

  const groups = React.useMemo((): ByTarget<ReadonlyArray<AnyFilter>> => {
    const inTarget = (target: StorageTarget) => filters.filter((filter) => (filter.storage ?? defaultTarget) === target);
    return { url: inTarget("url"), localStorage: inTarget("localStorage") };
  }, [filters, defaultTarget]);

  const codecs = React.useMemo(
    (): ByTarget<Codecs<Saved>> => ({ url: codecsOf(groups.url), localStorage: codecsOf(groups.localStorage) }),
    [groups],
  );
  const [urlSaved, urlActions] = useUrlState<Saved>(undefined, {
    codecs: codecs.url,
    ...(urlNamespace === undefined ? {} : { namespace: urlNamespace }),
  });
  const [localSaved, localActions] = useLocalStorageState<Saved>(undefined, {
    key: localStorageKey,
    codecs: codecs.localStorage,
  });
  const storages = React.useMemo(
    (): ByTarget<PersistedStateActions<Saved>> => ({ url: urlActions, localStorage: localActions }),
    [urlActions, localActions],
  );

  // What each Filter makes of its saved string; a string saved while its
  // options were loading is checked once they load. Worked out again each
  // render, since a sync Resolver can return other options at any time, and
  // kept stable while the outcome stays the same. Worked out from this
  // render's inputs only, so a render React discards leaves nothing behind.
  const saved: ByTarget<Saved> = { url: urlSaved, localStorage: localSaved };
  const restoredNow: Readonly<Record<string, Restored<unknown>>> = Object.fromEntries(
    targets.flatMap((target) => groups[target].map((filter) => [filter.id, restore(filter, saved[target][filter.id])])),
  );
  const restoredSignature = restoredKey(restoredNow, filters);
  const restored = React.useMemo(() => restoredNow, [groups, restoredSignature]);

  const values = React.useMemo(
    (): Saved => Object.fromEntries(Object.entries(restored).map(([id, { value }]) => [id, value])),
    [restored],
  );

  // Saved values a Filter dropped or changed (e.g. no longer among the
  // options) are dropped or changed in storage too, once the render commits.
  React.useEffect(() => {
    patchEach(storages, groups, (targetFilters) =>
      Object.fromEntries(
        targetFilters.filter((filter) => restored[filter.id]?.stale).map((filter) => [filter.id, values[filter.id]]),
      ),
    );
  }, [storages, groups, restored, values]);

  const [unmanaged, setUnmanaged] = React.useState<ColumnFiltersState>([]);

  const columnFilters = React.useMemo(
    (): ColumnFiltersState => [
      ...filters.flatMap((filter) =>
        values[filter.id] === undefined ? [] : [{ id: filter.columnId, value: values[filter.id] }],
      ),
      ...unmanaged,
    ],
    [filters, values, unmanaged],
  );

  // The latest committed column filters, also updated by each change so that
  // several changes before the next render build on each other. Set once the
  // render commits, so a render React discards leaves it alone.
  const current = React.useRef(columnFilters);
  React.useLayoutEffect(() => {
    current.current = columnFilters;
  }, [columnFilters]);

  const onColumnFiltersChange = React.useCallback<OnChangeFn<ColumnFiltersState>>(
    (updater) => {
      const previous = current.current;
      const next = functionalUpdate(updater, previous);
      current.current = next;
      const managed = new Set(filters.map((filter) => filter.columnId));
      setUnmanaged(next.filter((entry) => !managed.has(entry.id)));
      patchEach(storages, groups, (targetFilters) => valuesOf(targetFilters, previous, next));
    },
    [filters, storages, groups],
  );

  return { state: { columnFilters }, onColumnFiltersChange, filterStatus: filterStatus as FilterStatuses<Filters> };
}
