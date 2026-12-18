import type { FilterFn, Row, RowData, TableFeatures } from "@tanstack/react-table";
import type { Filter } from "@upsrt/filters";

/**
 * Types a client-side `filterFn` from a Filter: the value it receives is the
 * Filter's value. The library does no per-row matching itself (ADR 0002);
 * this only carries the type.
 */
export const filterFn =
  <V, TFeatures extends TableFeatures, TData extends RowData>(
    _filter: Filter<string, V>,
    matches: (row: Row<TFeatures, TData>, columnId: string, value: V) => boolean,
  ): FilterFn<TFeatures, TData> =>
  (row, columnId, value) =>
    matches(row, columnId, value);
