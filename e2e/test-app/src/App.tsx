import {
  type ColumnFiltersState,
  columnFilteringFeature,
  createColumnHelper,
  filterFn_includesString,
  flexRender,
  tableFeatures,
  useTable,
} from "@tanstack/react-table";
import { textFilter } from "@upsrt/filters";
import { useTableState } from "@upsrt/react-table";
import { useEffect, useState } from "react";
import { fetchPersons, type Person, type PersonsResponse } from "./api";

// Registered once at module level: only these features get state and APIs.
// Filtering is manual (the mock server filters), but TanStack still resolves
// the "auto" filterFn of a text column, so it must be registered.
const features = tableFeatures({
  columnFilteringFeature,
  filterFns: { includesString: filterFn_includesString },
});

// One Filter per filterable column; each is linked to the column with its id.
// Filters are saved in the URL by default; lastName overrides that with local storage.
const filters = [textFilter({ id: "firstName" }), textFilter({ id: "lastName", storage: "localStorage" })];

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
  const tableState = useTableState({ filters, urlNamespace: "test-table", localStorageKey: "e2e-test-table" });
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
  const lastName = table.getColumn("lastName");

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
          Last name
          <input
            data-testid="last-name-filter"
            type="text"
            value={(lastName?.getFilterValue() as string | undefined) ?? ""}
            onChange={(event) => lastName?.setFilterValue(event.target.value)}
          />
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
