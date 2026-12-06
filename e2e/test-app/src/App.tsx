import {
  type ColumnFiltersState,
  columnFilteringFeature,
  createColumnHelper,
  filterFn_includesString,
  filterFn_inNumberRange,
  flexRender,
  tableFeatures,
  useTable,
} from "@tanstack/react-table";
import { type NumericRange, numericFilter, numericRangeFilter, textFilter } from "@upsrt/filters";
import { useTableState } from "@upsrt/react-table";
import { useEffect, useState } from "react";
import { fetchPersons, type Person, type PersonsResponse } from "./api";

// Registered once at module level: only these features get state and APIs.
// Filtering is manual (the mock server filters), but TanStack still resolves
// the "auto" filterFn of a text column, so it must be registered.
const features = tableFeatures({
  columnFilteringFeature,
  filterFns: { includesString: filterFn_includesString, inNumberRange: filterFn_inNumberRange },
});

// One Filter per filterable column; each is linked to the column with its id.
const SALARY_BOUNDS = { min: 0, max: 200000 } as const;
const filters = [
  textFilter({ id: "firstName" }),
  numericFilter({ id: "age", min: 0, max: 120 }),
  numericRangeFilter({ id: "salary", ...SALARY_BOUNDS }),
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
  const age = table.getColumn("age");
  const salary = table.getColumn("salary");
  const salaryRange = salary?.getFilterValue() as NumericRange | undefined;
  // Sets one end of the salary range; the other end defaults to its bound.
  const setSalaryEnd = (end: 0 | 1, value: number) => {
    const next: [number, number] = [...(salaryRange ?? [SALARY_BOUNDS.min, SALARY_BOUNDS.max])];
    next[end] = value;
    salary?.setFilterValue(next);
  };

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
          Age
          <input
            data-testid="age-filter"
            type="number"
            value={(age?.getFilterValue() as number | undefined) ?? ""}
            onChange={(event) => age?.setFilterValue(event.target.valueAsNumber)}
          />
        </label>
        <label>
          Salary from
          <input
            data-testid="salary-min-filter"
            type="number"
            value={salaryRange?.[0] ?? ""}
            onChange={(event) => setSalaryEnd(0, event.target.valueAsNumber)}
          />
        </label>
        <label>
          Salary to
          <input
            data-testid="salary-max-filter"
            type="number"
            value={salaryRange?.[1] ?? ""}
            onChange={(event) => setSalaryEnd(1, event.target.valueAsNumber)}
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
