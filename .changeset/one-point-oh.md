---
"use-persisting-state-for-react-table": major
---

Rewrite: a smaller, filters-first API for TanStack Table v9.

- `useTableState({ filters, storage, urlNamespace, localStorageKey })` returns controlled `columnFilters`, `onColumnFiltersChange` and `filterStatus`, to spread into `useTable`.
- One factory per filter type: `selectFilter`, `multiSelectFilter`, `textFilter`, `numericFilter`, `numericRangeFilter`, `dateFilter`, `dateRangeFilter`, `booleanFilter`, `customFilter`. Each has a replaceable codec and validates saved values; invalid or stale values are dropped from storage.
- Filters are saved in the URL or in local storage, with a list default and a per-Filter override.
- Select options come from a Resolver: a list, a sync function or an async function, detected automatically, with `showSavedWhileLoading` opt-in.
- `filterFn` types a client-side TanStack `filterFn` from a Filter's value.
- `useUrlState` and `useLocalStorageState`, the hooks Filters are saved through, are included and exported for other state. The `use-url-state-reacthook` and `@lucasriondel/use-local-storage-reacthook` packages are deprecated, with a pointer to this library.
- Requires `react >=18` and `@tanstack/react-table ^9`; `effect` v4 is a dependency.

Breaking: the 0.x API is removed.
