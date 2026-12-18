# use-persisting-state-for-react-table

Persist [TanStack Table v9](https://tanstack.com/table) filters in the URL or in
local storage. Declare each Filter with a small factory, spread one hook's
result into `useTable`, and the table's column filters survive reloads, shared
links and back/forward navigation.

- One factory per filter type: text, select, multi-select, number, number
  range, date, date range, boolean and custom.
- Saved values are checked when read back: invalid or stale values are dropped
  from the table and from storage.
- Options can come from a static list, a function, or an async function
  (detected automatically).
- Plain TypeScript API. Filter value types are inferred from the factories.

The library is a state manager, not a row filter: it hands typed values to
TanStack's `columnFilters`. Client-side tables keep their own `filterFn`;
server-side tables send `columnFilters` to their API.

## Install

```bash
npm install use-persisting-state-for-react-table @tanstack/react-table react
```

| Package                 | Range    | Kind                                    |
| ----------------------- | -------- | --------------------------------------- |
| `react`                 | `>=18`   | peer dependency                         |
| `@tanstack/react-table` | `^9`     | peer dependency                         |
| `effect`                | `^4`     | dependency, installed for you (internal) |

Everything is exported from the package root.

## Quick start

```tsx
import {
  columnFilteringFeature,
  createColumnHelper,
  createFilteredRowModel,
  tableFeatures,
  useTable,
} from "@tanstack/react-table";
import { filterFn, selectFilter, textFilter, useTableState } from "use-persisting-state-for-react-table";

type Person = { name: string; status: "active" | "inactive" };

// Each Filter drives the column with the same id and is saved under that id.
const name = textFilter({ id: "name" });
const status = selectFilter({ id: "status", options: ["active", "inactive"] });
const filters = [name, status];

const features = tableFeatures({ columnFilteringFeature, filteredRowModel: createFilteredRowModel() });
const ch = createColumnHelper<typeof features, Person>();
const columns = ch.columns([
  ch.accessor("name", {
    // `value` is typed from the Filter: a string here.
    filterFn: filterFn(name, (row, columnId, value) =>
      String(row.getValue(columnId)).toLowerCase().includes(value.toLowerCase()),
    ),
  }),
  ch.accessor("status", {
    filterFn: filterFn(status, (row, columnId, value) => row.getValue(columnId) === value),
  }),
]);

export function People({ data }: { data: Person[] }) {
  const tableState = useTableState({ filters });
  const table = useTable({ features, columns, data, ...tableState });
  const nameColumn = table.getColumn("name");

  return (
    <>
      <input
        value={(nameColumn?.getFilterValue() as string | undefined) ?? ""}
        onChange={(event) => nameColumn?.setFilterValue(event.target.value)}
      />
      <ul>
        {table.getRowModel().rows.map((row) => (
          <li key={row.id}>{row.original.name}</li>
        ))}
      </ul>
    </>
  );
}
```

Typing "ad" in the input sets the URL to `?name=ad`. Reloading the page
restores the filter. Clearing the input removes the search param.

## `useTableState`

`useTableState(options)` takes:

| Option            | Default        | Meaning                                                                 |
| ----------------- | -------------- | ----------------------------------------------------------------------- |
| `filters`         | `[]`           | The Filters, each declared by a factory.                                |
| `storage`         | `"url"`        | Where Filters are saved unless a Filter sets its own `storage`.         |
| `urlNamespace`    | none           | Prefix for search params, then named `${urlNamespace}.${filterId}`.     |
| `localStorageKey` | `"data-table"` | The local storage key that every Filter saved in local storage shares. |

It returns a `TableState`, to spread into `useTable` options:

- `state.columnFilters`: the controlled column filters, read from storage.
- `onColumnFiltersChange`: saves each Filter's new value.
- `filterStatus`: each Filter's options status by Filter id (see
  [Async Resolvers](#async-resolvers)).

Each change is checked by its Filter: an empty or invalid value (an empty
string, a select value not among the options, a number out of bounds) removes
the Filter's value from storage. Column filters of columns without a Filter are
kept in memory only. A list of Filters declared inline in the component is
fine: the hook keeps each Filter from one render to the next while its
declaration (id, column, storage, codec, bounds, options) is the same, and
follows a change to it. Functions (codecs, Resolvers) are compared by their
source code, so an inline async Resolver is not called again every render:
swapping one for another is followed, but an inline function that reads other
variables over time is not. List those variables in the Filter's `deps`, e.g.
`selectFilter({ id: "user", options: () => fetchUsers(teamId), deps: [teamId] })`:
a change to them builds the Filter anew.

## Filter factories

Every factory takes these options:

| Option    | Meaning                                                              |
| --------- | -------------------------------------------------------------------- |
| `id`      | Names the Filter, and the key its value is saved under.              |
| `column`  | The column this Filter drives, when it is not the column named `id`. |
| `codec`   | Replaces the built-in codec (see [Codecs](#codecs)).                 |
| `storage` | `"url"` or `"localStorage"`, overriding the list's default.          |
| `deps`    | Values its inline functions read, e.g. `[teamId]`: a change rebuilds it. |

Factories describe valid values only, never UI settings. A value outside the
bounds is rejected, never clamped.

```ts
import {
  booleanFilter,
  type Codec,
  customFilter,
  dateFilter,
  dateRangeFilter,
  type FilterValue,
  multiSelectFilter,
  numericFilter,
  numericRangeFilter,
  selectFilter,
  textFilter,
} from "use-persisting-state-for-react-table";

// A non-empty string. Saved as is: "?q=123".
export const search = textFilter({ id: "q", column: "name" });

// One of the options. The value type is inferred: "active" | "inactive".
export const status = selectFilter({ id: "status", options: ["active", "inactive"] });

// Number options stay numbers: "?level=2" reads back as 2.
export const level = selectFilter({ id: "level", options: [1, 2, 3] });

// A non-empty list of options, kept once each. Saved as a JSON list: '?teams=["design","sales"]'.
export const teams = multiSelectFilter({ id: "teams", options: ["design", "sales", "support"] });

// A finite number within min/max, on a step counted from min. Saved as digits: "?age=42".
export const age = numericFilter({ id: "age", min: 0, max: 120, step: 1 });

// A [from, to] tuple, both ends included and put in order. Saved as "?salary=50000,80000".
// A reversed range is swapped, not dropped: from the table or from storage
// ("?salary=80000,50000"), it becomes [50000, 80000] and storage is rewritten in order.
export const salary = numericRangeFilter({ id: "salary", min: 0, max: 200_000 });

// A calendar day: a Date at local midnight, within min/max (time of day ignored).
// Saved as "YYYY-MM-DD", so it reads back as the same day in any time zone.
export const birthdate = dateFilter({ id: "birthdate", min: new Date(1940, 0, 1), max: new Date() });

// A { from?, to? } range of calendar days, at least one end set, in order, within
// min/max and minDays/maxDays (both ends counted). Saved as "?hired=2024-01-01..2024-03-31";
// an open end is left empty: "2024-01-01..".
export const hired = dateRangeFilter({ id: "hired", minDays: 1, maxDays: 366 });

// true or false; false is a value, not an empty Filter. Saved as "true" or "false".
export const remote = booleanFilter({ id: "remote" });

// Any value type, saved through the codec it is given (required).
// Throw in decode to reject a saved string.
type Letters = { from: string; to: string };
const lettersCodec: Codec<Letters> = {
  encode: ({ from, to }) => `${from}-${to}`,
  decode: (raw) => {
    const match = /^([A-Z])-([A-Z])$/.exec(raw);
    if (!match?.[1] || !match[2]) throw new Error(`Not a letter range: "${raw}"`);
    return { from: match[1], to: match[2] };
  },
};
export const lastName = customFilter({ id: "lastName", codec: lettersCodec });

// Each Filter's value type, for typing your own controls.
export type StatusValue = FilterValue<typeof status>; // "active" | "inactive"
export type SalaryValue = FilterValue<typeof salary>; // NumericRange: readonly [from: number, to: number]
export type HiredValue = FilterValue<typeof hired>; // DateRange: { from?: Date; to?: Date }
```

| Factory              | Value                          | Specific options                         |
| -------------------- | ------------------------------ | ---------------------------------------- |
| `textFilter`         | `string`                       |                                          |
| `selectFilter`       | one of `options`               | `options`, `showSavedWhileLoading`       |
| `multiSelectFilter`  | `ReadonlyArray` of `options`   | `options`, `showSavedWhileLoading`       |
| `numericFilter`      | `number`                       | `min`, `max`, `step`                     |
| `numericRangeFilter` | `NumericRange` (`[from, to]`)  | `min`, `max`, `step`                     |
| `dateFilter`         | `Date` (local midnight)        | `min`, `max`                             |
| `dateRangeFilter`    | `DateRange` (`{ from?, to? }`) | `min`, `max`, `minDays`, `maxDays`       |
| `booleanFilter`      | `boolean`                      |                                          |
| `customFilter`       | the codec's value type         | `codec` (required)                       |

## Codecs

A codec turns a Filter's value into the string saved in storage, and back:

```ts
import { type Codec, textFilter } from "use-persisting-state-for-react-table";

// Saves the search lower-cased.
const lowerCase: Codec<string> = {
  encode: (value) => value.toLowerCase(),
  decode: (raw) => raw.toLowerCase(),
};

export const search = textFilter({ id: "q", codec: lowerCase });
```

Every built-in factory ships one (see the comments above) and accepts a
replacement through `codec`. If `decode` throws, the saved value is ignored.
Whatever `decode` returns is still checked by the Filter (bounds, options):
a value the Filter rejects is dropped, and removed from storage.

## Storage targets

Filters are saved in the URL's search params by default, one param per Filter.
Set a default for the whole list with `storage`, and override it per Filter:

```tsx
import { textFilter, useTableState } from "use-persisting-state-for-react-table";

const filters = [
  textFilter({ id: "name" }),
  // Shareable: kept in links.
  textFilter({ id: "email", storage: "url" }),
];

export function usePeopleTableState() {
  // Saved in local storage under the "people-table" key, except `email`, saved
  // in the URL as "?people.email=...".
  return useTableState({
    filters,
    storage: "localStorage",
    localStorageKey: "people-table",
    urlNamespace: "people",
  });
}
```

URL writes replace the current history entry. Every table reading the same
params or local storage key stays in sync, including on back/forward
navigation and across tabs for local storage.

## Async Resolvers

`selectFilter` and `multiSelectFilter` take their `options` from a Resolver:

- a static list: `options: ["active", "inactive"]`;
- a sync function, called each time the options are needed, so the list can
  change over time: `options: () => store.teams`;
- an async function, called once, the first time the options are needed.

A function is detected as async when it returns a promise. No flag needed.

```tsx
import { multiSelectFilter, useTableState } from "use-persisting-state-for-react-table";

const fetchTeams = async (): Promise<ReadonlyArray<string>> => {
  const response = await fetch("/api/teams");
  return (await response.json()) as ReadonlyArray<string>;
};

const filters = [
  multiSelectFilter({ id: "teams", options: fetchTeams }),
  // Shows the saved teams right away, unchecked, while the options load.
  multiSelectFilter({ id: "managers", options: fetchTeams, showSavedWhileLoading: true }),
];

export function useTeamsTableState() {
  const tableState = useTableState({ filters });
  // "loading" | "ready" | "error", by Filter id.
  const { teams } = tableState.filterStatus;
  const loading = Object.values(tableState.filterStatus).includes("loading");
  // e.g. wait for `!loading` before fetching rows with `tableState.state.columnFilters`.
  return { tableState, teams, loading };
}
```

While an async Resolver loads:

- `filterStatus[id]` is `"loading"`, and the hook re-renders once it settles.
- The Filter's saved value stays in storage, unapplied: its column filter is
  empty. With `showSavedWhileLoading: true`, the saved value is applied right
  away, without checking it against the options.
- Changes to other Filters do not touch its saved value.

Once the options load, `filterStatus[id]` is `"ready"`: the saved value is
checked, and dropped from the table and from storage when it is not among the
options. If the promise rejects, `filterStatus[id]` is `"error"`: the Filter
has no options, its saved value stays in storage unapplied.

## Client-side filtering: `filterFn`

The library does no per-row matching. `filterFn(filter, matches)` builds a
TanStack `filterFn` whose `value` argument is typed from the Filter:

```ts
import { columnFilteringFeature, type Row, tableFeatures } from "@tanstack/react-table";
import { filterFn, numericRangeFilter } from "use-persisting-state-for-react-table";

type Employee = { salary: number };
const features = tableFeatures({ columnFilteringFeature });

export const salary = numericRangeFilter({ id: "salary", min: 0 });

// `[from, to]` is the Filter's NumericRange.
export const salaryFilterFn = filterFn(salary, (row: Row<typeof features, Employee>, columnId, [from, to]) => {
  const value = row.getValue<number>(columnId);
  return value >= from && value <= to;
});
```

Pass it as the column's `filterFn` (see the [quick start](#quick-start)).
Server-side tables use `manualFiltering: true` and send
`tableState.state.columnFilters` to their API instead.

## Persistence hooks

The hooks Filters are saved through are exported too, for other state:

```ts
import { useLocalStorageState, useUrlState } from "use-persisting-state-for-react-table";

export function usePageState() {
  // One search param per key; keys without a codec are saved as JSON.
  const [url, urlActions] = useUrlState<{ page: number }>({ page: 1 }, { namespace: "people" });
  // One local storage key for the whole object, synced across tabs.
  const [prefs, prefsActions] = useLocalStorageState<{ dense: boolean }>({ dense: false }, { key: "prefs" });
  return {
    page: url.page,
    nextPage: () => urlActions.set("page", url.page + 1),
    dense: prefs.dense,
    toggleDense: () => prefsActions.patch({ dense: !prefs.dense }),
  };
}
```

`useUrlState(defaults?, options?)` keeps one search param per key:

| Option      | Default     | Meaning                                                         |
| ----------- | ----------- | --------------------------------------------------------------- |
| `codecs`    | none        | A codec per key; keys without one are saved as JSON.            |
| `namespace` | none        | Prefix for the search params, then named `${namespace}.${key}`. |
| `history`   | `"replace"` | Whether a write replaces the history entry or pushes a new one. |

Without a `namespace`, `setState` and `clear` reset only the keys that have a
default or a codec, so other search params are kept.

`useLocalStorageState(defaults, options)` keeps the whole object under one
local storage key, as JSON:

| Option   | Default    | Meaning                                              |
| -------- | ---------- | ---------------------------------------------------- |
| `key`    | (required) | The local storage key.                               |
| `codecs` | none       | A codec per key; keys without one are saved as JSON. |

Both return `[state, actions]`. A key set to `undefined` or to its default is
removed from storage. Actions: `setState`, `set`, `patch`, `remove`, `clear`.
A saved value its codec cannot decode is ignored. The state is read again when
storage, `codecs` or `defaults` change: declare them outside the component (or
memoize them) to keep the state stable across renders.

## Development

This repo is a Bun workspaces monorepo. Only `use-persisting-state-for-react-table`
(`packages/library`) is published; the other workspace packages are private and
bundled into it at build time (see `docs/adr/0003-one-published-package.md`).

| Path                   | Purpose                                         |
| ---------------------- | ----------------------------------------------- |
| `packages/persistence` | URL and local storage persistence               |
| `packages/filters`     | Table-agnostic filters core                     |
| `packages/react-table` | TanStack Table + React adapter                  |
| `packages/library`     | The published package: bundles the packages above |
| `e2e`                  | Playwright end-to-end tests and their test app  |

```bash
bun install
bun run typecheck
bun run test            # all workspaces, including README examples
bun run test:coverage   # 100% lines and branches on filters and persistence
bun run build           # builds packages/library into packages/library/dist
bun run test:e2e        # Playwright (run `bunx playwright install` first)
```

Releases use Changesets: see [PUBLISH.md](PUBLISH.md).

## License

MIT
