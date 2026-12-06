import { type ColumnFiltersState, functionalUpdate, type OnChangeFn } from "@tanstack/react-table";
import type { AnyFilter, FilterStatus } from "@upsrt/filters";
import { savedValue, storageCodec } from "@upsrt/filters/internal";
import { type Codecs, useUrlState } from "@upsrt/persistence";
import * as React from "react";

export interface TableStateOptions<Filters extends ReadonlyArray<AnyFilter>> {
  /** The Filters, each declared by a Filter factory such as `textFilter`. */
  readonly filters?: Filters;
  /** Prefix for the search params, which are then named `${urlNamespace}.${filterId}`. */
  readonly urlNamespace?: string;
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
 * The Filters, kept stable across renders while their ids and columns do not
 * change, so a list declared inline does not rebuild the state every render.
 */
const useStableFilters = (filters: ReadonlyArray<AnyFilter>): ReadonlyArray<AnyFilter> => {
  const signature = JSON.stringify(filters.map((filter) => [filter.kind, filter.id, filter.columnId]));
  const latest = React.useRef(filters);
  latest.current = filters;
  return React.useMemo(() => latest.current, [signature]);
};

/**
 * Each Filter's status, re-read when an async Resolver settles. Reading a
 * status the first time calls the Filter's Resolver.
 */
const useFilterStatuses = (filters: ReadonlyArray<AnyFilter>): Readonly<Record<string, FilterStatus>> => {
  const [, settled] = React.useReducer((count: number) => count + 1, 0);
  React.useEffect(() => {
    let mounted = true;
    for (const filter of filters) {
      if (filter.status() === "loading") void filter.settled().then(() => mounted && settled());
    }
    return () => {
      mounted = false;
    };
  }, [filters]);
  const statuses = filters.map((filter) => [filter.id, filter.status()] as const);
  const signature = JSON.stringify(statuses);
  // Kept stable while no status changes.
  return React.useMemo(() => Object.fromEntries(statuses), [signature]);
};

/**
 * Persisting state for a TanStack Table v9 instance. Each Filter drives the
 * column filter of its linked column and is saved in the URL under its id.
 * Column filters of columns without a Filter are kept in memory only.
 */
export function useTableState<const Filters extends ReadonlyArray<AnyFilter> = []>(
  options: TableStateOptions<Filters>,
): TableState<Filters> {
  const filters = useStableFilters(options.filters ?? noFilters);
  const filterStatus = useFilterStatuses(filters);
  const { urlNamespace } = options;

  // Ids of the Filters whose saved string no longer matches their value, found
  // while reading storage; rewritten (or removed) once the render is committed.
  const stale = React.useRef(new Set<string>());
  const codecs = React.useMemo(
    () =>
      Object.fromEntries(
        filters.map((filter) => [filter.id, storageCodec(filter, () => stale.current.add(filter.id))]),
      ) as Codecs<Saved>,
    [filters],
  );
  const [saved, storage] = useUrlState<Saved>(undefined, {
    codecs,
    ...(urlNamespace === undefined ? {} : { namespace: urlNamespace }),
  });

  // Each Filter's value; a value saved while its options were loading is
  // checked once they load.
  const values = React.useMemo(
    (): Saved =>
      Object.fromEntries(
        filters.map((filter) => [filter.id, savedValue(filter, saved[filter.id], () => stale.current.add(filter.id))]),
      ),
    // `filterStatus` too: a pending value is checked once its options load.
    [filters, saved, filterStatus],
  );

  // Saved values a Filter dropped or changed (e.g. no longer among the
  // options) are dropped or changed in storage too.
  React.useEffect(() => {
    if (stale.current.size === 0) return;
    const ids = [...stale.current];
    stale.current.clear();
    storage.patch(Object.fromEntries(ids.map((id) => [id, values[id]])));
  }, [values, storage]);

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

  // The latest column filters, also updated by each change so that several
  // changes before the next render build on each other.
  const current = React.useRef(columnFilters);
  current.current = columnFilters;

  const onColumnFiltersChange = React.useCallback<OnChangeFn<ColumnFiltersState>>(
    (updater) => {
      const previous = current.current;
      const next = functionalUpdate(updater, previous);
      current.current = next;
      const managed = new Set(filters.map((filter) => filter.columnId));
      setUnmanaged(next.filter((entry) => !managed.has(entry.id)));
      const valueOf = (state: ColumnFiltersState, filter: AnyFilter) =>
        state.find((entry) => entry.id === filter.columnId)?.value;
      storage.patch(
        Object.fromEntries(
          filters
            // A Filter whose options are not ready cannot check its value:
            // its saved value stays as is unless this change touches it.
            .filter((filter) => filter.status() === "ready" || valueOf(next, filter) !== valueOf(previous, filter))
            .map((filter) => [filter.id, filter.parse(valueOf(next, filter))]),
        ),
      );
    },
    [filters, storage],
  );

  return { state: { columnFilters }, onColumnFiltersChange, filterStatus: filterStatus as FilterStatuses<Filters> };
}
