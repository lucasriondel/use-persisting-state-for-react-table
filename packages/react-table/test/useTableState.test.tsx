import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it } from "@effect/vitest";
import { textFilter } from "@upsrt/filters";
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

describe("useTableState storage targets", () => {
  const saved = (key = "data-table") => JSON.parse(window.localStorage.getItem(key) ?? "{}");

  afterEach(() => window.localStorage.clear());

  it("saves every Filter to local storage when that is the list's default", () => {
    const filters = [textFilter({ id: "firstName" })];
    const first = renderHook(() => useTableState({ filters, storage: "localStorage" }));
    act(() => first.result.current.onColumnFiltersChange([{ id: "firstName", value: "ada" }]));
    expect(saved()).toEqual({ firstName: "ada" });
    expect(search()).toBe("");
    first.unmount();
    const { result } = renderHook(() => useTableState({ filters, storage: "localStorage" }));
    expect(result.current.state.columnFilters).toEqual([{ id: "firstName", value: "ada" }]);
  });

  it("saves a Filter to its own target, side by side with the list's default", () => {
    visit("?lastName=stale");
    window.localStorage.setItem("data-table", JSON.stringify({ firstName: "stale" }));
    const filters = [textFilter({ id: "firstName" }), textFilter({ id: "lastName", storage: "localStorage" })];
    const first = renderHook(() => useTableState({ filters }));
    expect(first.result.current.state.columnFilters).toEqual([]);
    act(() =>
      first.result.current.onColumnFiltersChange([
        { id: "firstName", value: "ada" },
        { id: "lastName", value: "lovelace" },
      ]),
    );
    expect(search()).toBe("?lastName=stale&firstName=ada");
    expect(saved()).toEqual({ firstName: "stale", lastName: "lovelace" });
    first.unmount();
    const { result } = renderHook(() => useTableState({ filters }));
    expect(result.current.state.columnFilters).toEqual([
      { id: "firstName", value: "ada" },
      { id: "lastName", value: "lovelace" },
    ]);
  });

  it("saves a Filter to the URL when it overrides a local storage default", () => {
    const filters = [textFilter({ id: "firstName", storage: "url" }), textFilter({ id: "lastName" })];
    const { result } = renderHook(() => useTableState({ filters, storage: "localStorage" }));
    act(() =>
      result.current.onColumnFiltersChange([
        { id: "firstName", value: "ada" },
        { id: "lastName", value: "lovelace" },
      ]),
    );
    expect(search()).toBe("?firstName=ada");
    expect(saved()).toEqual({ lastName: "lovelace" });
  });

  it("removes a local storage value when its column filter is cleared", () => {
    window.localStorage.setItem("data-table", JSON.stringify({ firstName: "ada" }));
    const { result } = renderHook(() =>
      useTableState({ filters: [textFilter({ id: "firstName" })], storage: "localStorage" }),
    );
    act(() => result.current.onColumnFiltersChange([]));
    expect(saved()).toEqual({});
    expect(result.current.state.columnFilters).toEqual([]);
  });

  it("saves under the given local storage key", () => {
    const { result } = renderHook(() =>
      useTableState({ filters: [textFilter({ id: "firstName" })], storage: "localStorage", localStorageKey: "people" }),
    );
    act(() => result.current.onColumnFiltersChange([{ id: "firstName", value: "ada" }]));
    expect(saved("people")).toEqual({ firstName: "ada" });
    expect(window.localStorage.getItem("data-table")).toBeNull();
  });

  it("ignores an invalid value saved in local storage", () => {
    window.localStorage.setItem("data-table", JSON.stringify({ firstName: "" }));
    const { result } = renderHook(() =>
      useTableState({ filters: [textFilter({ id: "firstName" })], storage: "localStorage" }),
    );
    expect(result.current.state.columnFilters).toEqual([]);
  });

  it("does not touch local storage when every Filter is saved in the URL", () => {
    const { result } = renderHook(() => useTableState({ filters: [textFilter({ id: "firstName" })] }));
    act(() => result.current.onColumnFiltersChange([{ id: "firstName", value: "ada" }]));
    expect(window.localStorage.length).toBe(0);
  });
});
