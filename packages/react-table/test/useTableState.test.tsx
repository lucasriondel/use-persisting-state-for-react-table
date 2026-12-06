import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it } from "@effect/vitest";
import { booleanFilter, type Codec, customFilter, textFilter } from "@upsrt/filters";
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

describe("useTableState with a booleanFilter", () => {
  it("saves false as a value and restores it as a boolean", () => {
    const filters = [booleanFilter({ id: "active" })];
    const first = renderHook(() => useTableState({ filters }));
    act(() => first.result.current.onColumnFiltersChange([{ id: "active", value: false }]));
    expect(search()).toBe("?active=false");
    first.unmount();
    const { result } = renderHook(() => useTableState({ filters }));
    expect(result.current.state.columnFilters).toEqual([{ id: "active", value: false }]);
  });

  it("restores true from the URL", () => {
    visit("?active=true");
    const { result } = renderHook(() => useTableState({ filters: [booleanFilter({ id: "active" })] }));
    expect(result.current.state.columnFilters).toEqual([{ id: "active", value: true }]);
  });

  it("ignores a saved value that is not a boolean", () => {
    visit("?active=yes");
    const { result } = renderHook(() => useTableState({ filters: [booleanFilter({ id: "active" })] }));
    expect(result.current.state.columnFilters).toEqual([]);
  });
});

describe("useTableState with a customFilter", () => {
  const letters: Codec<{ from: string; to: string }> = {
    encode: ({ from, to }) => `${from}-${to}`,
    decode: (raw) => {
      const match = /^([A-Z])-([A-Z])$/.exec(raw);
      if (!match) throw new Error("not a letter range");
      return { from: match[1]!, to: match[2]! };
    },
  };

  it("saves its value through its codec and restores it after a reload", () => {
    const filters = [customFilter({ id: "lastName", codec: letters })];
    const first = renderHook(() => useTableState({ filters }));
    act(() => first.result.current.onColumnFiltersChange([{ id: "lastName", value: { from: "A", to: "M" } }]));
    expect(search()).toBe("?lastName=A-M");
    first.unmount();
    const { result } = renderHook(() => useTableState({ filters }));
    expect(result.current.state.columnFilters).toEqual([{ id: "lastName", value: { from: "A", to: "M" } }]);
  });

  it("ignores a saved value its codec rejects", () => {
    visit("?lastName=whatever");
    const { result } = renderHook(() => useTableState({ filters: [customFilter({ id: "lastName", codec: letters })] }));
    expect(result.current.state.columnFilters).toEqual([]);
  });
});
