import {
  type ColumnFiltersState,
  columnFilteringFeature,
  createColumnHelper,
  filterFn_includesString,
  filterFn_weakEquals,
  flexRender,
  tableFeatures,
  useTable,
} from "@tanstack/react-table";
import { type DateRange, dateFilter, dateRangeFilter, textFilter } from "@upsrt/filters";
import { useTableState } from "@upsrt/react-table";
import { useEffect, useState } from "react";
import { fetchPersons, type Person, type PersonsResponse } from "./api";

// Registered once at module level: only these features get state and APIs.
// Filtering is manual (the mock server filters), but TanStack still resolves
// the "auto" filterFn of each column (includesString for text, weakEquals for
// date values), so they must be registered.
const features = tableFeatures({
  columnFilteringFeature,
  filterFns: { includesString: filterFn_includesString, weakEquals: filterFn_weakEquals },
});

// One Filter per filterable column; each is linked to the column with its id.
const filters = [
  textFilter({ id: "firstName" }),
  dateFilter({ id: "birthdate", min: new Date(1940, 0, 1), max: new Date(2010, 11, 31) }),
  dateRangeFilter({ id: "hiringDate" }),
];

// A date input's "YYYY-MM-DD" and the local-midnight Date the date Filters hold.
const toInputValue = (date: Date | undefined) =>
  date === undefined
    ? ""
    : `${String(date.getFullYear()).padStart(4, "0")}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
const fromInputValue = (value: string) => {
  const [year, month, day] = value.split("-").map(Number);
  return value === "" ? undefined : new Date(year ?? 0, (month ?? 1) - 1, day);
};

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
  const birthdate = table.getColumn("birthdate");
  const hiringDate = table.getColumn("hiringDate");
  const hiringRange = (hiringDate?.getFilterValue() as DateRange | undefined) ?? {};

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
          Birth date
          <input
            data-testid="birthdate-filter"
            type="date"
            value={toInputValue(birthdate?.getFilterValue() as Date | undefined)}
            onChange={(event) => birthdate?.setFilterValue(fromInputValue(event.target.value))}
          />
        </label>
        <label>
          Hired from
          <input
            data-testid="hiring-date-from-filter"
            type="date"
            value={toInputValue(hiringRange.from)}
            onChange={(event) => hiringDate?.setFilterValue({ ...hiringRange, from: fromInputValue(event.target.value) })}
          />
        </label>
        <label>
          Hired to
          <input
            data-testid="hiring-date-to-filter"
            type="date"
            value={toInputValue(hiringRange.to)}
            onChange={(event) => hiringDate?.setFilterValue({ ...hiringRange, to: fromInputValue(event.target.value) })}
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
