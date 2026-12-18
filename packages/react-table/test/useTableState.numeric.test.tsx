import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it } from "@effect/vitest";
import { numericFilter, numericRangeFilter } from "@upsrt/filters";
import { useTableState } from "@upsrt/react-table";

const visit = (search: string) => window.history.replaceState(null, "", `/${search}`);
const search = () => decodeURIComponent(window.location.search);

afterEach(() => {
  cleanup();
  visit("");
});

describe("useTableState with a numericFilter", () => {
  const filters = [numericFilter({ id: "age", min: 0, max: 120 })];

  it("restores the number saved in the URL as a number", () => {
    visit("?age=36");
    const { result } = renderHook(() => useTableState({ filters }));
    expect(result.current.state.columnFilters).toEqual([{ id: "age", value: 36 }]);
  });

  it("saves a number to the URL and restores it after a reload", () => {
    const first = renderHook(() => useTableState({ filters }));
    act(() => first.result.current.onColumnFiltersChange([{ id: "age", value: 36 }]));
    expect(search()).toBe("?age=36");
    first.unmount();
    const { result } = renderHook(() => useTableState({ filters }));
    expect(result.current.state.columnFilters).toEqual([{ id: "age", value: 36 }]);
  });

  it("ignores a saved number outside min and max", () => {
    visit("?age=500");
    const { result } = renderHook(() => useTableState({ filters }));
    expect(result.current.state.columnFilters).toEqual([]);
  });

  it("clears the Filter when the new value is out of range", () => {
    visit("?age=36");
    const { result } = renderHook(() => useTableState({ filters }));
    act(() => result.current.onColumnFiltersChange([{ id: "age", value: 500 }]));
    expect(search()).toBe("");
    expect(result.current.state.columnFilters).toEqual([]);
  });

  it("clears the Filter when an emptied number input gives NaN", () => {
    visit("?age=36");
    const { result } = renderHook(() => useTableState({ filters }));
    act(() => result.current.onColumnFiltersChange([{ id: "age", value: Number.NaN }]));
    expect(search()).toBe("");
  });
});

describe("useTableState with a numericRangeFilter", () => {
  const filters = [numericRangeFilter({ id: "salary", min: 0, max: 200000 })];

  it("restores the range saved in the URL", () => {
    visit("?salary=50000,80000");
    const { result } = renderHook(() => useTableState({ filters }));
    expect(result.current.state.columnFilters).toEqual([{ id: "salary", value: [50000, 80000] }]);
  });

  it("saves a reversed range in order", () => {
    const { result } = renderHook(() => useTableState({ filters }));
    act(() => result.current.onColumnFiltersChange([{ id: "salary", value: [80000, 50000] }]));
    expect(search()).toBe("?salary=50000,80000");
    expect(result.current.state.columnFilters).toEqual([{ id: "salary", value: [50000, 80000] }]);
  });

  it("puts a reversed range from a shared URL back in order, in the URL too", () => {
    visit("?salary=80000,50000");
    const { result } = renderHook(() => useTableState({ filters }));
    expect(result.current.state.columnFilters).toEqual([{ id: "salary", value: [50000, 80000] }]);
    expect(search()).toBe("?salary=50000,80000");
  });

  it("ignores a saved range with an end outside min and max", () => {
    visit("?salary=50000,900000");
    const { result } = renderHook(() => useTableState({ filters }));
    expect(result.current.state.columnFilters).toEqual([]);
  });

  it("saves and restores through a replacement codec", () => {
    const dash = {
      encode: ([from, to]: readonly [number, number]) => `${from}-${to}`,
      decode: (raw: string): readonly [number, number] => {
        const [from, to] = raw.split("-").map(Number);
        return [from as number, to as number];
      },
    };
    const custom = [numericRangeFilter({ id: "salary", codec: dash })];
    const first = renderHook(() => useTableState({ filters: custom }));
    act(() => first.result.current.onColumnFiltersChange([{ id: "salary", value: [1, 2] }]));
    expect(search()).toBe("?salary=1-2");
    first.unmount();
    const { result } = renderHook(() => useTableState({ filters: custom }));
    expect(result.current.state.columnFilters).toEqual([{ id: "salary", value: [1, 2] }]);
  });
});
