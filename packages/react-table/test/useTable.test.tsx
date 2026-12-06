import {
  columnFilteringFeature,
  createColumnHelper,
  createFilteredRowModel,
  tableFeatures,
  useTable,
} from "@tanstack/react-table";
import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, expectTypeOf, it } from "@effect/vitest";
import { textFilter } from "@upsrt/filters";
import { filterFn, useTableState } from "@upsrt/react-table";

type Person = { id: number; firstName: string };

const people: Person[] = [
  { id: 1, firstName: "Ada" },
  { id: 2, firstName: "Grace" },
  { id: 3, firstName: "Adele" },
];

const features = tableFeatures({ columnFilteringFeature, filteredRowModel: createFilteredRowModel() });
const firstName = textFilter({ id: "firstName" });
const filters = [firstName];

const ch = createColumnHelper<typeof features, Person>();
const columns = ch.columns([
  ch.accessor("firstName", {
    filterFn: filterFn(firstName, (row, columnId, value) => {
      expectTypeOf(value).toEqualTypeOf<string>();
      return String(row.getValue(columnId)).toLowerCase().startsWith(value.toLowerCase());
    }),
  }),
]);

const visit = (search: string) => window.history.replaceState(null, "", `/${search}`);

const useFixture = () => {
  const tableState = useTableState({ filters });
  return useTable({ features, columns, data: people, ...tableState });
};

const names = (table: ReturnType<typeof useFixture>) =>
  table.getRowModel().rows.map((row) => row.original.firstName);

afterEach(() => {
  cleanup();
  visit("");
});

describe("useTableState driving a client-side TanStack Table", () => {
  it("filters rows with the column's own filterFn, given the Filter's typed value", () => {
    const { result } = renderHook(useFixture);
    act(() => result.current.getColumn("firstName")?.setFilterValue("ad"));
    expect(names(result.current)).toEqual(["Ada", "Adele"]);
    expect(window.location.search).toBe("?firstName=ad");
  });

  it("restores the filtered rows from the URL", () => {
    visit("?firstName=gr");
    const { result } = renderHook(useFixture);
    expect(result.current.getColumn("firstName")?.getFilterValue()).toBe("gr");
    expect(names(result.current)).toEqual(["Grace"]);
  });

  it("shows every row again once the filter is cleared", () => {
    visit("?firstName=gr");
    const { result } = renderHook(useFixture);
    act(() => result.current.getColumn("firstName")?.setFilterValue(""));
    expect(names(result.current)).toEqual(["Ada", "Grace", "Adele"]);
    expect(window.location.search).toBe("");
  });
});
