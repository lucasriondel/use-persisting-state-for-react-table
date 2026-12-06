import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it } from "@effect/vitest";
import { multiSelectFilter, selectFilter, textFilter } from "@upsrt/filters";
import { useTableState } from "@upsrt/react-table";

const visit = (search: string) => window.history.replaceState(null, "", `/${search}`);
const search = () => decodeURIComponent(window.location.search);

afterEach(() => {
  cleanup();
  visit("");
});

describe("useTableState without Filters", () => {
  it("keeps column filters in state only", () => {
    const { result } = renderHook(() => useTableState({}));
    expect(result.current.state.columnFilters).toEqual([]);
    act(() => result.current.onColumnFiltersChange([{ id: "age", value: 36 }]));
    expect(result.current.state.columnFilters).toEqual([{ id: "age", value: 36 }]);
    expect(search()).toBe("");
  });
});

describe("useTableState with a textFilter", () => {
  it("restores the Filter value saved in the URL into columnFilters", () => {
    visit("?firstName=ada");
    const { result } = renderHook(() => useTableState({ filters: [textFilter({ id: "firstName" })] }));
    expect(result.current.state.columnFilters).toEqual([{ id: "firstName", value: "ada" }]);
  });

  it("saves a column filter change to the URL and reads it back", () => {
    const { result } = renderHook(() => useTableState({ filters: [textFilter({ id: "firstName" })] }));
    act(() => result.current.onColumnFiltersChange((previous) => [...previous, { id: "firstName", value: "ada" }]));
    expect(search()).toBe("?firstName=ada");
    expect(result.current.state.columnFilters).toEqual([{ id: "firstName", value: "ada" }]);
  });

  it("accepts a new state as well as an updater", () => {
    const { result } = renderHook(() => useTableState({ filters: [textFilter({ id: "firstName" })] }));
    act(() => result.current.onColumnFiltersChange([{ id: "firstName", value: "ada" }]));
    expect(search()).toBe("?firstName=ada");
  });

  it("removes the value from the URL when the column filter is cleared", () => {
    visit("?firstName=ada");
    const { result } = renderHook(() => useTableState({ filters: [textFilter({ id: "firstName" })] }));
    act(() => result.current.onColumnFiltersChange([]));
    expect(search()).toBe("");
    expect(result.current.state.columnFilters).toEqual([]);
  });

  it("keeps digits typed in a text Filter as text across a reload", () => {
    const filters = [textFilter({ id: "firstName" })];
    const first = renderHook(() => useTableState({ filters }));
    act(() => first.result.current.onColumnFiltersChange([{ id: "firstName", value: "123" }]));
    first.unmount();
    const { result } = renderHook(() => useTableState({ filters }));
    expect(result.current.state.columnFilters).toEqual([{ id: "firstName", value: "123" }]);
  });

  it("drives the column it is linked to and saves under its own id", () => {
    visit("?name=ada");
    const { result } = renderHook(() =>
      useTableState({ filters: [textFilter({ id: "name", column: "firstName" })] }),
    );
    expect(result.current.state.columnFilters).toEqual([{ id: "firstName", value: "ada" }]);
    act(() => result.current.onColumnFiltersChange([{ id: "firstName", value: "grace" }]));
    expect(search()).toBe("?name=grace");
  });

  it("names its search params after the URL namespace", () => {
    visit("?people.firstName=ada&firstName=ignored");
    const { result } = renderHook(() =>
      useTableState({ filters: [textFilter({ id: "firstName" })], urlNamespace: "people" }),
    );
    expect(result.current.state.columnFilters).toEqual([{ id: "firstName", value: "ada" }]);
    act(() => result.current.onColumnFiltersChange([{ id: "firstName", value: "grace" }]));
    expect(search()).toBe("?people.firstName=grace&firstName=ignored");
  });

  it("leaves search params it does not own untouched", () => {
    visit("?tab=details");
    const { result } = renderHook(() => useTableState({ filters: [textFilter({ id: "firstName" })] }));
    act(() => result.current.onColumnFiltersChange([{ id: "firstName", value: "ada" }]));
    expect(search()).toBe("?tab=details&firstName=ada");
  });

  it("saves and restores through a replacement codec", () => {
    const reversed = { encode: (v: string) => [...v].reverse().join(""), decode: (raw: string) => [...raw].reverse().join("") };
    const filters = [textFilter({ id: "firstName", codec: reversed })];
    const { result } = renderHook(() => useTableState({ filters }));
    act(() => result.current.onColumnFiltersChange([{ id: "firstName", value: "ada l" }]));
    expect(new URLSearchParams(window.location.search).get("firstName")).toBe("l ada");
    expect(result.current.state.columnFilters).toEqual([{ id: "firstName", value: "ada l" }]);
  });

  it("ignores a saved value its codec rejects", () => {
    visit("?firstName=x");
    const strict = { encode: (v: string) => v, decode: (): string => { throw new Error("nope"); } };
    const { result } = renderHook(() => useTableState({ filters: [textFilter({ id: "firstName", codec: strict })] }));
    expect(result.current.state.columnFilters).toEqual([]);
  });

  it("ignores an empty saved value", () => {
    visit("?firstName=");
    const { result } = renderHook(() => useTableState({ filters: [textFilter({ id: "firstName" })] }));
    expect(result.current.state.columnFilters).toEqual([]);
  });

  it("keeps column filters without a Filter in state, without saving them", () => {
    const { result } = renderHook(() => useTableState({ filters: [textFilter({ id: "firstName" })] }));
    act(() =>
      result.current.onColumnFiltersChange([
        { id: "firstName", value: "ada" },
        { id: "age", value: 36 },
      ]),
    );
    expect(result.current.state.columnFilters).toEqual([
      { id: "firstName", value: "ada" },
      { id: "age", value: 36 },
    ]);
    expect(search()).toBe("?firstName=ada");
  });
});

describe("useTableState with a selectFilter", () => {
  const filters = [selectFilter({ id: "status", options: ["active", "inactive"] })];

  it("saves the picked option to the URL and restores it", () => {
    const first = renderHook(() => useTableState({ filters }));
    act(() => first.result.current.onColumnFiltersChange([{ id: "status", value: "active" }]));
    expect(search()).toBe("?status=active");
    first.unmount();
    const { result } = renderHook(() => useTableState({ filters }));
    expect(result.current.state.columnFilters).toEqual([{ id: "status", value: "active" }]);
  });

  it("restores a number option as a number", () => {
    visit("?size=2");
    const { result } = renderHook(() => useTableState({ filters: [selectFilter({ id: "size", options: [1, 2] })] }));
    expect(result.current.state.columnFilters).toEqual([{ id: "size", value: 2 }]);
  });

  it("drops a saved value that is not among the options, from the Filter and from the URL", () => {
    visit("?tab=details&status=archived");
    const { result } = renderHook(() => useTableState({ filters }));
    expect(result.current.state.columnFilters).toEqual([]);
    expect(search()).toBe("?tab=details");
  });

  it("drops a saved value its codec cannot read from the URL", () => {
    visit("?status=active");
    const strict = { encode: (v: "active" | "inactive") => v, decode: (): "active" => { throw new Error("nope"); } };
    renderHook(() => useTableState({ filters: [selectFilter({ id: "status", options: ["active", "inactive"], codec: strict })] }));
    expect(search()).toBe("");
  });

  it("does not save a value that is not among the options", () => {
    const { result } = renderHook(() => useTableState({ filters }));
    act(() => result.current.onColumnFiltersChange([{ id: "status", value: "archived" }]));
    expect(search()).toBe("");
    expect(result.current.state.columnFilters).toEqual([]);
  });
});

describe("useTableState with a multiSelectFilter", () => {
  const filters = [multiSelectFilter({ id: "teams", options: ["finance", "sales", "hr", "dev"] })];

  it("saves the picked options to the URL and restores them", () => {
    const first = renderHook(() => useTableState({ filters }));
    act(() => first.result.current.onColumnFiltersChange([{ id: "teams", value: ["finance", "dev"] }]));
    expect(search()).toBe('?teams=["finance","dev"]');
    first.unmount();
    const { result } = renderHook(() => useTableState({ filters }));
    expect(result.current.state.columnFilters).toEqual([{ id: "teams", value: ["finance", "dev"] }]);
  });

  it("drops the saved values that are not among the options, from the Filter and from the URL", () => {
    visit(`?teams=${encodeURIComponent('["finance","marketing"]')}`);
    const { result } = renderHook(() => useTableState({ filters }));
    expect(result.current.state.columnFilters).toEqual([{ id: "teams", value: ["finance"] }]);
    expect(search()).toBe('?teams=["finance"]');
  });

  it("drops a saved list without any option from the URL", () => {
    visit(`?teams=${encodeURIComponent('["marketing"]')}`);
    const { result } = renderHook(() => useTableState({ filters }));
    expect(result.current.state.columnFilters).toEqual([]);
    expect(search()).toBe("");
  });

  it("clears the Filter when every option is unpicked", () => {
    visit(`?teams=${encodeURIComponent('["finance"]')}`);
    const { result } = renderHook(() => useTableState({ filters }));
    act(() => result.current.onColumnFiltersChange([{ id: "teams", value: [] }]));
    expect(search()).toBe("");
    expect(result.current.state.columnFilters).toEqual([]);
  });
});
