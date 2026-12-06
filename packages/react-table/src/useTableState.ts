import { type ColumnFiltersState, functionalUpdate, type OnChangeFn } from "@tanstack/react-table";
import type { AnyFilter, StorageTarget } from "@upsrt/filters";
import { storageCodec } from "@upsrt/filters/internal";
import { type Codecs, useLocalStorageState, useUrlState } from "@upsrt/persistence";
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

/** Spread into `useTable` options: controlled state and its change handlers. */
export interface TableState {
  readonly state: { readonly columnFilters: ColumnFiltersState };
  readonly onColumnFiltersChange: OnChangeFn<ColumnFiltersState>;
}

type Saved = Record<string, unknown>;

const noFilters: ReadonlyArray<AnyFilter> = [];

/**
 * The Filters, kept stable across renders while their ids and columns do not
 * change, so a list declared inline does not rebuild the state every render.
 */
const useStableFilters = (filters: ReadonlyArray<AnyFilter>): ReadonlyArray<AnyFilter> => {
  const signature = JSON.stringify(filters.map((filter) => [filter.kind, filter.id, filter.columnId, filter.storage]));
  const latest = React.useRef(filters);
  latest.current = filters;
  return React.useMemo(() => latest.current, [signature]);
};

/** The storage codecs of the given Filters; each adds its Filter's id to `stale` when its saved string is stale. */
const codecsOf = (filters: ReadonlyArray<AnyFilter>, stale: Set<string>): Codecs<Saved> =>
  Object.fromEntries(
    filters.map((filter) => [filter.id, storageCodec(filter, () => stale.add(filter.id))]),
  ) as Codecs<Saved>;

/** The values of the given Filters, read from the next column filters. */
const valuesOf = (filters: ReadonlyArray<AnyFilter>, next: ColumnFiltersState): Saved =>
  Object.fromEntries(
    filters.map((filter) => [filter.id, filter.parse(next.find((entry) => entry.id === filter.columnId)?.value)]),
  );

/**
 * Persisting state for a TanStack Table v9 instance. Each Filter drives the
 * column filter of its linked column and is saved under its id, in the URL or
 * in local storage: its own `storage`, else the list's `storage`, else the URL.
 * Column filters of columns without a Filter are kept in memory only.
 */
export function useTableState<const Filters extends ReadonlyArray<AnyFilter> = []>(
  options: TableStateOptions<Filters>,
): TableState {
  const filters = useStableFilters(options.filters ?? noFilters);
  const { storage: defaultTarget = "url", urlNamespace, localStorageKey = "data-table" } = options;

  const [urlFilters, localFilters] = React.useMemo(() => {
    const inLocal = (filter: AnyFilter) => (filter.storage ?? defaultTarget) === "localStorage";
    return [filters.filter((filter) => !inLocal(filter)), filters.filter(inLocal)] as const;
  }, [filters, defaultTarget]);

  // Ids of the Filters whose saved string no longer matches their value, found
  // while reading storage; rewritten (or removed) once the render is committed.
  const stale = React.useRef(new Set<string>());
  const urlCodecs = React.useMemo(() => codecsOf(urlFilters, stale.current), [urlFilters]);
  const localCodecs = React.useMemo(() => codecsOf(localFilters, stale.current), [localFilters]);
  const [urlSaved, urlStorage] = useUrlState<Saved>(undefined, {
    codecs: urlCodecs,
    ...(urlNamespace === undefined ? {} : { namespace: urlNamespace }),
  });
  const [localSaved, localStorage] = useLocalStorageState<Saved>(undefined, {
    key: localStorageKey,
    codecs: localCodecs,
  });

  // Saved values a Filter dropped or changed (e.g. no longer among the
  // options) are dropped or changed in storage too.
  React.useEffect(() => {
    if (stale.current.size === 0) return;
    const ids = new Set(stale.current);
    stale.current.clear();
    const staleOf = (targetFilters: ReadonlyArray<AnyFilter>, saved: Saved): Saved =>
      Object.fromEntries(targetFilters.filter((filter) => ids.has(filter.id)).map((filter) => [filter.id, saved[filter.id]]));
    const urlStale = staleOf(urlFilters, urlSaved);
    const localStale = staleOf(localFilters, localSaved);
    if (Object.keys(urlStale).length > 0) urlStorage.patch(urlStale);
    if (Object.keys(localStale).length > 0) localStorage.patch(localStale);
  }, [urlFilters, localFilters, urlSaved, localSaved, urlStorage, localStorage]);

  const [unmanaged, setUnmanaged] = React.useState<ColumnFiltersState>([]);

  const columnFilters = React.useMemo((): ColumnFiltersState => {
    const local = new Set(localFilters);
    return [
      ...filters.flatMap((filter) => {
        const value = (local.has(filter) ? localSaved : urlSaved)[filter.id];
        return value === undefined ? [] : [{ id: filter.columnId, value }];
      }),
      ...unmanaged,
    ];
  }, [filters, localFilters, urlSaved, localSaved, unmanaged]);

  // The latest column filters, also updated by each change so that several
  // changes before the next render build on each other.
  const current = React.useRef(columnFilters);
  current.current = columnFilters;

  const onColumnFiltersChange = React.useCallback<OnChangeFn<ColumnFiltersState>>(
    (updater) => {
      const next = functionalUpdate(updater, current.current);
      current.current = next;
      const managed = new Set(filters.map((filter) => filter.columnId));
      setUnmanaged(next.filter((entry) => !managed.has(entry.id)));
      if (urlFilters.length > 0) urlStorage.patch(valuesOf(urlFilters, next));
      if (localFilters.length > 0) localStorage.patch(valuesOf(localFilters, next));
    },
    [filters, urlFilters, localFilters, urlStorage, localStorage],
  );

  return { state: { columnFilters }, onColumnFiltersChange };
}
