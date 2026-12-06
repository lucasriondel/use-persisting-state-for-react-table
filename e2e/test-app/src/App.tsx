import {
  type ColumnFiltersState,
  columnFilteringFeature,
  createColumnHelper,
  filterFn_arrIncludes,
  filterFn_equals,
  filterFn_includesString,
  filterFn_inNumberRange,
  filterFn_weakEquals,
  flexRender,
  tableFeatures,
  useTable,
} from "@tanstack/react-table";
import {
  booleanFilter,
  type Codec,
  customFilter,
  type DateRange,
  dateFilter,
  dateRangeFilter,
  multiSelectFilter,
  type NumericRange,
  numericFilter,
  numericRangeFilter,
  selectFilter,
  textFilter,
} from "@upsrt/filters";
import { useTableState } from "@upsrt/react-table";
import { useEffect, useState } from "react";
import { fetchPersons, fetchTeams, type Person, type PersonsResponse, teams } from "./api";

// Registered once at module level: only these features get state and APIs.
// Filtering is manual (the mock server filters), but TanStack still resolves
// the "auto" filterFn of each column (includesString for text, arrIncludes for
// lists, weakEquals for date values, and so on), so they must be registered.
const features = tableFeatures({
  columnFilteringFeature,
  filterFns: {
    arrIncludes: filterFn_arrIncludes,
    equals: filterFn_equals,
    includesString: filterFn_includesString,
    inNumberRange: filterFn_inNumberRange,
    weakEquals: filterFn_weakEquals,
  },
});

const statuses = ["active", "inactive"] as const;
// `?e2e.teamsOptions=fail` makes the teams Resolver reject.
const failTeams = new URLSearchParams(window.location.search).get("e2e.teamsOptions") === "fail";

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

const SALARY_BOUNDS = { min: 0, max: 200000 } as const;

// Filters are saved in the URL by default; email overrides that with local storage.
// The teams options come from a slow async Resolver.
const filters = [
  textFilter({ id: "firstName" }),
  textFilter({ id: "email", storage: "localStorage" }),
  selectFilter({ id: "status", options: statuses }),
  multiSelectFilter({ id: "teams", options: () => fetchTeams(failTeams) }),
  booleanFilter({ id: "active" }),
  customFilter({ id: "lastName", codec: letterRangeCodec }),
  numericFilter({ id: "age", min: 0, max: 120 }),
  numericRangeFilter({ id: "salary", ...SALARY_BOUNDS }),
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
  ch.accessor((row) => row.status === "active", {
    id: "active",
    header: "Active",
    cell: (info) => (info.getValue() ? "Yes" : "No"),
  }),
]);

const PAGE_SIZE = 10;

/**
 * Fetches the filtered persons from the mock server, as a server-side table
 * would, once `enabled` (no Filter is still loading its options).
 */
const usePersons = (columnFilters: ColumnFiltersState, enabled: boolean) => {
  const [response, setResponse] = useState<PersonsResponse | undefined>(undefined);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!enabled) return;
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
  }, [columnFilters, enabled]);

  return { response, loading };
};

export function App() {
  const tableState = useTableState({ filters, urlNamespace: "test-table", localStorageKey: "e2e-test-table" });
  const filtersLoading = Object.values(tableState.filterStatus).includes("loading");
  const { response, loading } = usePersons(tableState.state.columnFilters, !filtersLoading);

  const table = useTable({
    features,
    columns,
    data: response?.data ?? [],
    manualFiltering: true,
    getRowId: (row) => String(row.id),
    ...tableState,
  });

  const firstName = table.getColumn("firstName");
  const email = table.getColumn("email");
  const status = table.getColumn("status");
  const pickedTeams = (table.getColumn("teams")?.getFilterValue() as ReadonlyArray<string> | undefined) ?? [];
  const toggleTeam = (team: string, picked: boolean) =>
    table.getColumn("teams")?.setFilterValue(picked ? [...pickedTeams, team] : pickedTeams.filter((t) => t !== team));
  const active = table.getColumn("active");
  const lastName = table.getColumn("lastName");
  const activeValue = active?.getFilterValue() as boolean | undefined;
  const lastNameValue = lastName?.getFilterValue() as LetterRange | undefined;
  const age = table.getColumn("age");
  const salary = table.getColumn("salary");
  const salaryRange = salary?.getFilterValue() as NumericRange | undefined;
  // Sets one end of the salary range; the other end defaults to its bound.
  const setSalaryEnd = (end: 0 | 1, value: number) => {
    const next: [number, number] = [...(salaryRange ?? [SALARY_BOUNDS.min, SALARY_BOUNDS.max])];
    next[end] = value;
    salary?.setFilterValue(next);
  };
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
          Status
          <select
            data-testid="status-filter"
            value={(status?.getFilterValue() as string | undefined) ?? ""}
            onChange={(event) => status?.setFilterValue(event.target.value)}
          >
            <option value="">All</option>
            {statuses.map((value) => (
              <option key={value} value={value}>
                {value}
              </option>
            ))}
          </select>
        </label>
        <fieldset data-testid="teams-filter">
          <legend>Teams</legend>
          <output data-testid="teams-filter-status">{tableState.filterStatus.teams}</output>
          {teams.map((team) => (
            <label key={team}>
              <input
                data-testid={`teams-${team}`}
                type="checkbox"
                checked={pickedTeams.includes(team)}
                onChange={(event) => toggleTeam(team, event.target.checked)}
              />
              {team}
            </label>
          ))}
        </fieldset>
        <label>
          Email
          <input
            data-testid="email-filter"
            type="text"
            value={(email?.getFilterValue() as string | undefined) ?? ""}
            onChange={(event) => email?.setFilterValue(event.target.value)}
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
