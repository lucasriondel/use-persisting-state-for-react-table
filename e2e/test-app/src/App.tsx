import {
  type ColumnFiltersState,
  columnFilteringFeature,
  createColumnHelper,
  filterFn_equals,
  filterFn_includesString,
  flexRender,
  tableFeatures,
  useTable,
} from "@tanstack/react-table";
import { booleanFilter, type Codec, customFilter, textFilter } from "@upsrt/filters";
import { useTableState } from "@upsrt/react-table";
import { useEffect, useState } from "react";
import { fetchPersons, type Person, type PersonsResponse } from "./api";

// Registered once at module level: only these features get state and APIs.
// Filtering is manual (the mock server filters), but TanStack still resolves
// the "auto" filterFn of a text column, so it must be registered.
const features = tableFeatures({
  columnFilteringFeature,
  filterFns: { equals: filterFn_equals, includesString: filterFn_includesString },
});

// One Filter per filterable column; each is linked to the column with its id.
// A letter range on last names, e.g. `{ from: "A", to: "M" }`, saved as `A-M`.
type LetterRange = { from: string; to: string };
const letterRangeCodec: Codec<LetterRange> = {
  encode: ({ from, to }) => `${from}-${to}`,
  decode: (raw) => {
    const match = /^([A-Z])-([A-Z])$/.exec(raw);
    if (!match) throw new Error(`Not a letter range: "${raw}"`);
    return { from: match[1]!, to: match[2]! };
  },
};

const filters = [
  textFilter({ id: "firstName" }),
  booleanFilter({ id: "active" }),
  customFilter({ id: "lastName", codec: letterRangeCodec }),
];

const ch = createColumnHelper<typeof features, Person>();

const columns = ch.columns([
  ch.accessor("id", { header: "ID" }),
  ch.accessor("firstName", { header: "First Name" }),
  ch.accessor("lastName", { header: "Last Name" }),
  ch.accessor("age", { header: "Age" }),
  ch.accessor("status", { header: "Status" }),
  ch.accessor("email", { header: "Email" }),
  ch.accessor("birthdate", { header: "Birth Date" }),
  ch.accessor("hiringDate", { header: "Hiring Date" }),
  ch.accessor("salary", { header: "Salary" }),
  ch.accessor("teams", { header: "Teams", cell: (info) => info.getValue().join(", ") }),
  ch.accessor((row) => row.status === "active", {
    id: "active",
    header: "Active",
    cell: (info) => (info.getValue() ? "Yes" : "No"),
  }),
]);

const PAGE_SIZE = 10;

/** Fetches the filtered persons from the mock server, as a server-side table would. */
const usePersons = (columnFilters: ColumnFiltersState) => {
  const [response, setResponse] = useState<PersonsResponse | undefined>(undefined);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    fetchPersons({ pagination: { pageIndex: 0, pageSize: PAGE_SIZE }, filters: columnFilters }).then((next) => {
      if (cancelled) return;
      setResponse(next);
      setLoading(false);
    });
    return () => {
      cancelled = true;
    };
  }, [columnFilters]);

  return { response, loading };
};

export function App() {
  const tableState = useTableState({ filters, urlNamespace: "test-table" });
  const { response, loading } = usePersons(tableState.state.columnFilters);

  const table = useTable({
    features,
    columns,
    data: response?.data ?? [],
    manualFiltering: true,
    getRowId: (row) => String(row.id),
    ...tableState,
  });

  const firstName = table.getColumn("firstName");
  const active = table.getColumn("active");
  const lastName = table.getColumn("lastName");
  const activeValue = active?.getFilterValue() as boolean | undefined;
  const lastNameValue = lastName?.getFilterValue() as LetterRange | undefined;

  return (
    <main>
      <h1 data-testid="app-title">E2E test app</h1>

      <section aria-label="Filters">
        <label>
          First name
          <input
            data-testid="first-name-filter"
            type="text"
            value={(firstName?.getFilterValue() as string | undefined) ?? ""}
            onChange={(event) => firstName?.setFilterValue(event.target.value)}
          />
        </label>
        <label>
          Active
          <select
            data-testid="active-filter"
            value={activeValue === undefined ? "" : String(activeValue)}
            onChange={(event) =>
              active?.setFilterValue(event.target.value === "" ? undefined : event.target.value === "true")
            }
          >
            <option value="">Any</option>
            <option value="true">Yes</option>
            <option value="false">No</option>
          </select>
        </label>
        <label>
          Last name
          <select
            data-testid="last-name-range-filter"
            value={lastNameValue === undefined ? "" : letterRangeCodec.encode(lastNameValue)}
            onChange={(event) =>
              lastName?.setFilterValue(
                event.target.value === "" ? undefined : letterRangeCodec.decode(event.target.value),
              )
            }
          >
            <option value="">Any</option>
            <option value="A-M">A to M</option>
            <option value="N-Z">N to Z</option>
          </select>
        </label>
      </section>

      <p data-testid="current-state">Column Filters: {tableState.state.columnFilters.length}</p>
      <p data-testid="row-count">Rows: {response?.rowCount ?? 0}</p>
      {loading && <p data-testid="loading-data">Loading…</p>}

      <table data-testid="data-table">
        <thead>
          {table.getHeaderGroups().map((headerGroup) => (
            <tr key={headerGroup.id}>
              {headerGroup.headers.map((header) => (
                <th key={header.id} data-testid={`header-${header.id}`}>
                  {flexRender(header.column.columnDef.header, header.getContext())}
                </th>
              ))}
            </tr>
          ))}
        </thead>
        <tbody>
          {table.getRowModel().rows.map((row) => (
            <tr key={row.id}>
              {row.getAllCells().map((cell) => (
                <td key={cell.id} data-testid={`cell-${cell.column.id}-${row.id}`}>
                  {flexRender(cell.column.columnDef.cell, cell.getContext())}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </main>
  );
}
