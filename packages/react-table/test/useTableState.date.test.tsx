import { act, cleanup, renderHook } from "@testing-library/react";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "@effect/vitest";
import { dateFilter, dateRangeFilter } from "@upsrt/filters";
import { useTableState } from "@upsrt/react-table";

const visit = (search: string) => window.history.replaceState(null, "", `/${search}`);
const param = (name: string) => new URLSearchParams(window.location.search).get(name);
const day = (year: number, month: number, date: number) => new Date(year, month - 1, date);

afterEach(() => {
  cleanup();
  visit("");
});

describe("useTableState with a dateFilter", () => {
  it("restores the saved day into columnFilters, at local midnight", () => {
    visit("?birthdate=2006-07-03");
    const { result } = renderHook(() => useTableState({ filters: [dateFilter({ id: "birthdate" })] }));
    expect(result.current.state.columnFilters).toEqual([{ id: "birthdate", value: day(2006, 7, 3) }]);
  });

  it("keeps the restored value stable across renders", () => {
    visit("?birthdate=2006-07-03");
    const filters = [dateFilter({ id: "birthdate" })];
    const { result, rerender } = renderHook(() => useTableState({ filters }));
    const first = result.current.state.columnFilters;
    rerender();
    expect(result.current.state.columnFilters).toBe(first);
  });

  it("saves the picked day to the URL as YYYY-MM-DD, dropping the time of day", () => {
    const { result } = renderHook(() => useTableState({ filters: [dateFilter({ id: "birthdate" })] }));
    act(() => result.current.onColumnFiltersChange([{ id: "birthdate", value: new Date(2006, 6, 3, 14, 30) }]));
    expect(param("birthdate")).toBe("2006-07-03");
    expect(result.current.state.columnFilters).toEqual([{ id: "birthdate", value: day(2006, 7, 3) }]);
  });

  it("drops a day outside its bounds, from the URL and from the table", () => {
    const filters = [dateFilter({ id: "birthdate", min: day(2000, 1, 1), max: day(2010, 12, 31) })];
    visit("?birthdate=1999-12-31");
    const { result } = renderHook(() => useTableState({ filters }));
    expect(result.current.state.columnFilters).toEqual([]);
    act(() => result.current.onColumnFiltersChange([{ id: "birthdate", value: day(2011, 1, 1) }]));
    expect(param("birthdate")).toBeNull();
    expect(result.current.state.columnFilters).toEqual([]);
  });

  it("ignores a saved value that is not a calendar day", () => {
    visit("?birthdate=2006-02-30");
    const { result } = renderHook(() => useTableState({ filters: [dateFilter({ id: "birthdate" })] }));
    expect(result.current.state.columnFilters).toEqual([]);
  });
});

describe("useTableState with a dateRangeFilter", () => {
  it("restores a saved range, open ends included", () => {
    visit("?hiringDate=2010-01-01..&other=..2020-12-31");
    const { result } = renderHook(() =>
      useTableState({ filters: [dateRangeFilter({ id: "hiringDate" }), dateRangeFilter({ id: "other" })] }),
    );
    expect(result.current.state.columnFilters).toEqual([
      { id: "hiringDate", value: { from: day(2010, 1, 1) } },
      { id: "other", value: { to: day(2020, 12, 31) } },
    ]);
  });

  it("saves a picked range to the URL as from..to", () => {
    const { result } = renderHook(() => useTableState({ filters: [dateRangeFilter({ id: "hiringDate" })] }));
    act(() =>
      result.current.onColumnFiltersChange([
        { id: "hiringDate", value: { from: day(2010, 1, 1), to: day(2010, 12, 31) } },
      ]),
    );
    expect(param("hiringDate")).toBe("2010-01-01..2010-12-31");
    act(() => result.current.onColumnFiltersChange([{ id: "hiringDate", value: { from: undefined, to: undefined } }]));
    expect(param("hiringDate")).toBeNull();
    expect(result.current.state.columnFilters).toEqual([]);
  });

  it("drops a range longer than maxDays", () => {
    const filters = [dateRangeFilter({ id: "hiringDate", maxDays: 31 })];
    visit("?hiringDate=2010-01-01..2010-02-01");
    const { result } = renderHook(() => useTableState({ filters }));
    expect(result.current.state.columnFilters).toEqual([]);
    act(() =>
      result.current.onColumnFiltersChange([
        { id: "hiringDate", value: { from: day(2010, 1, 1), to: day(2010, 1, 31) } },
      ]),
    );
    expect(param("hiringDate")).toBe("2010-01-01..2010-01-31");
  });
});

describe.each(["Pacific/Kiritimati", "Europe/Paris", "America/Los_Angeles", "Pacific/Pago_Pago"])(
  "dates saved and reloaded in %s",
  (timeZone) => {
    let previous: string | undefined;
    beforeAll(() => {
      previous = process.env.TZ;
      process.env.TZ = timeZone;
    });
    afterAll(() => {
      if (previous === undefined) delete process.env.TZ;
      else process.env.TZ = previous;
    });

    it("read back as the same calendar days", () => {
      const filters = [dateFilter({ id: "birthdate" }), dateRangeFilter({ id: "hiringDate" })];
      const first = renderHook(() => useTableState({ filters }));
      act(() =>
        first.result.current.onColumnFiltersChange([
          { id: "birthdate", value: day(2024, 3, 31) },
          { id: "hiringDate", value: { from: day(2024, 3, 10), to: day(2024, 11, 3) } },
        ]),
      );
      expect(param("birthdate")).toBe("2024-03-31");
      expect(param("hiringDate")).toBe("2024-03-10..2024-11-03");
      first.unmount();

      const { result } = renderHook(() => useTableState({ filters }));
      expect(result.current.state.columnFilters).toEqual([
        { id: "birthdate", value: day(2024, 3, 31) },
        { id: "hiringDate", value: { from: day(2024, 3, 10), to: day(2024, 11, 3) } },
      ]);
    });
  },
);
