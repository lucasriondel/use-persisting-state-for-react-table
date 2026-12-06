import { type ColumnFiltersState, functionalUpdate, type OnChangeFn } from "@tanstack/react-table";
import type { AnyFilter } from "@upsrt/filters";
import { storageCodec } from "@upsrt/filters/internal";
import { type Codecs, useUrlState } from "@upsrt/persistence";
import * as React from "react";

export interface TableStateOptions<Filters extends ReadonlyArray<AnyFilter>> {
  /** The Filters, each declared by a Filter factory such as `textFilter`. */
  readonly filters?: Filters;
  /** Prefix for the search params, which are then named `${urlNamespace}.${filterId}`. */
  readonly urlNamespace?: string;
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
  const signature = JSON.stringify(filters.map((filter) => [filter.kind, filter.id, filter.columnId]));
  const latest = React.useRef(filters);
  latest.current = filters;
  return React.useMemo(() => latest.current, [signature]);
};

/**
 * Persisting state for a TanStack Table v9 instance. Each Filter drives the
 * column filter of its linked column and is saved in the URL under its id.
 * Column filters of columns without a Filter are kept in memory only.
 */
export function useTableState<const Filters extends ReadonlyArray<AnyFilter> = []>(
  options: TableStateOptions<Filters>,
): TableState {
  const filters = useStableFilters(options.filters ?? noFilters);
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

  // Saved values a Filter dropped or changed (e.g. no longer among the
  // options) are dropped or changed in storage too.
  React.useEffect(() => {
    if (stale.current.size === 0) return;
    const ids = [...stale.current];
    stale.current.clear();
    storage.patch(Object.fromEntries(ids.map((id) => [id, saved[id]])));
  }, [saved, storage]);

  const [unmanaged, setUnmanaged] = React.useState<ColumnFiltersState>([]);

  const columnFilters = React.useMemo(
    (): ColumnFiltersState => [
      ...filters.flatMap((filter) =>
        saved[filter.id] === undefined ? [] : [{ id: filter.columnId, value: saved[filter.id] }],
      ),
      ...unmanaged,
    ],
    [filters, saved, unmanaged],
  );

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
      storage.patch(
        Object.fromEntries(
          filters.map((filter) => [filter.id, filter.parse(next.find((entry) => entry.id === filter.columnId)?.value)]),
        ),
      );
    },
    [filters, storage],
  );

  return { state: { columnFilters }, onColumnFiltersChange };
}
