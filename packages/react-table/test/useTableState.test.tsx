import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, expectTypeOf, it } from "@effect/vitest";
import {
  booleanFilter,
  type Codec,
  customFilter,
  type FilterStatus,
  multiSelectFilter,
  selectFilter,
  textFilter,
} from "@upsrt/filters";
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

describe("useTableState with an async Resolver", () => {
  const deferred = <T,>() => {
    let resolve: (value: T) => void = () => {};
    let reject: (error: unknown) => void = () => {};
    const promise = new Promise<T>((done, fail) => ((resolve = done), (reject = fail)));
    return { promise, resolve, reject };
  };

  const statusFilter = (showSavedWhileLoading = false) => {
    const options = deferred<ReadonlyArray<string>>();
    const filter = selectFilter({ id: "status", options: () => options.promise, showSavedWhileLoading });
    return { filter, options };
  };

  it("tells which Filters are loading, and every Filter is ready otherwise", async () => {
    const { filter, options } = statusFilter();
    const { result } = renderHook(() => useTableState({ filters: [textFilter({ id: "firstName" }), filter] }));
    expect(result.current.filterStatus).toEqual({ firstName: "ready", status: "loading" });
    await act(async () => {
      options.resolve(["active"]);
      await filter.settled();
    });
    expect(result.current.filterStatus).toEqual({ firstName: "ready", status: "ready" });
  });

  it("types the status of each Filter by its id", () => {
    const { result } = renderHook(() =>
      useTableState({ filters: [textFilter({ id: "firstName" }), selectFilter({ id: "status", options: async () => ["active"] })] }),
    );
    expectTypeOf(result.current.filterStatus).toEqualTypeOf<{
      readonly firstName: FilterStatus;
      readonly status: FilterStatus;
    }>();
  });

  it("restores a saved value only once the options load", async () => {
    visit("?status=active");
    const { filter, options } = statusFilter();
    const { result } = renderHook(() => useTableState({ filters: [filter] }));
    expect(result.current.state.columnFilters).toEqual([]);
    expect(search()).toBe("?status=active");
    await act(async () => {
      options.resolve(["active", "inactive"]);
      await filter.settled();
    });
    expect(result.current.state.columnFilters).toEqual([{ id: "status", value: "active" }]);
    expect(search()).toBe("?status=active");
  });

  it("drops a saved value not among the loaded options, from the Filter and from the URL", async () => {
    visit("?status=archived");
    const { filter, options } = statusFilter(true);
    const { result } = renderHook(() => useTableState({ filters: [filter] }));
    expect(result.current.state.columnFilters).toEqual([{ id: "status", value: "archived" }]);
    await act(async () => {
      options.resolve(["active"]);
      await filter.settled();
    });
    expect(result.current.state.columnFilters).toEqual([]);
    expect(search()).toBe("");
  });

  it("shows a saved value before the options load when the Filter opts in", () => {
    visit("?status=active");
    const { filter } = statusFilter(true);
    const { result } = renderHook(() => useTableState({ filters: [filter] }));
    expect(result.current.state.columnFilters).toEqual([{ id: "status", value: "active" }]);
  });

  it("keeps a saved value in the URL while other Filters change", () => {
    visit("?status=active");
    const { filter } = statusFilter(true);
    const { result } = renderHook(() => useTableState({ filters: [textFilter({ id: "firstName" }), filter] }));
    act(() => result.current.onColumnFiltersChange((previous) => [...previous, { id: "firstName", value: "ada" }]));
    expect(search()).toBe("?status=active&firstName=ada");
    act(() => result.current.onColumnFiltersChange([{ id: "firstName", value: "grace" }]));
    expect(search()).toBe("?firstName=grace");
  });

  it("is in error when the Resolver rejects, keeping the saved value in the URL without applying it", async () => {
    visit("?status=active");
    const { filter, options } = statusFilter();
    const { result } = renderHook(() => useTableState({ filters: [filter] }));
    await act(async () => {
      options.reject(new Error("offline"));
      await filter.settled();
    });
    expect(result.current.filterStatus).toEqual({ status: "error" });
    expect(result.current.state.columnFilters).toEqual([]);
    expect(search()).toBe("?status=active");
  });

  it("saves a value edited while the options load, unchecked, and checks it once they load", async () => {
    visit(`?teams=${encodeURIComponent('["a","b"]')}`);
    const options = deferred<ReadonlyArray<string>>();
    const filter = multiSelectFilter({ id: "teams", options: () => options.promise, showSavedWhileLoading: true });
    const { result } = renderHook(() => useTableState({ filters: [filter] }));
    expect(result.current.state.columnFilters).toEqual([{ id: "teams", value: ["a", "b"] }]);
    act(() => result.current.onColumnFiltersChange([{ id: "teams", value: ["a"] }]));
    expect(search()).toBe('?teams=["a"]');
    expect(result.current.state.columnFilters).toEqual([{ id: "teams", value: ["a"] }]);
    await act(async () => {
      options.resolve(["a", "b"]);
      await filter.settled();
    });
    expect(result.current.state.columnFilters).toEqual([{ id: "teams", value: ["a"] }]);
    expect(search()).toBe('?teams=["a"]');
  });

  it("removes a value cleared while the options load", () => {
    visit(`?teams=${encodeURIComponent('["a"]')}`);
    const options = deferred<ReadonlyArray<string>>();
    const filter = multiSelectFilter({ id: "teams", options: () => options.promise, showSavedWhileLoading: true });
    const { result } = renderHook(() => useTableState({ filters: [filter] }));
    act(() => result.current.onColumnFiltersChange([{ id: "teams", value: [] }]));
    expect(search()).toBe("");
  });

  it("does not update after unmounting", async () => {
    const { filter, options } = statusFilter();
    const { unmount } = renderHook(() => useTableState({ filters: [filter] }));
    unmount();
    await act(async () => {
      options.resolve(["active"]);
      await filter.settled();
    });
    expect(filter.status()).toBe("ready");
  });
});

describe("useTableState with a sync function Resolver", () => {
  it("keeps a saved value while the Resolver returns no options, then checks it once it returns some", () => {
    visit("?tab=details&status=open");
    let data: ReadonlyArray<string> | undefined;
    const filters = [selectFilter({ id: "status", options: () => data ?? [] })];
    const { result, rerender } = renderHook(() => useTableState({ filters }));
    expect(result.current.state.columnFilters).toEqual([]);
    expect(search()).toBe("?tab=details&status=open");
    data = ["open", "closed"];
    rerender();
    expect(result.current.state.columnFilters).toEqual([{ id: "status", value: "open" }]);
    expect(search()).toBe("?tab=details&status=open");
  });

  it("drops a saved value missing from the options once the Resolver returns some", () => {
    visit("?status=archived");
    let data: ReadonlyArray<string> = [];
    const filters = [selectFilter({ id: "status", options: () => data })];
    const { rerender } = renderHook(() => useTableState({ filters }));
    expect(search()).toBe("?status=archived");
    data = ["open"];
    rerender();
    expect(search()).toBe("");
  });

  it("checks the applied value again when the Resolver returns other options", () => {
    visit(`?teams=${encodeURIComponent('["a","b"]')}`);
    let data: ReadonlyArray<string> = ["a", "b"];
    const filters = [multiSelectFilter({ id: "teams", options: () => data })];
    const { result, rerender } = renderHook(() => useTableState({ filters }));
    expect(result.current.state.columnFilters).toEqual([{ id: "teams", value: ["a", "b"] }]);
    data = ["a"];
    rerender();
    expect(result.current.state.columnFilters).toEqual([{ id: "teams", value: ["a"] }]);
    expect(search()).toBe('?teams=["a"]');
  });

  it("keeps the column filters stable across renders while the options stay the same", () => {
    visit("?status=open");
    const filters = [selectFilter({ id: "status", options: () => ["open"] })];
    const { result, rerender } = renderHook(() => useTableState({ filters }));
    const first = result.current.state.columnFilters;
    rerender();
    expect(result.current.state.columnFilters).toBe(first);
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

describe("useTableState with a stale value in local storage", () => {
  afterEach(() => window.localStorage.clear());

  it("drops a saved value that is not among the options from local storage only", () => {
    visit("?firstName=ada");
    window.localStorage.setItem("data-table", JSON.stringify({ status: "archived" }));
    const filters = [textFilter({ id: "firstName" }), selectFilter({ id: "status", options: ["active"], storage: "localStorage" })];
    const { result } = renderHook(() => useTableState({ filters }));
    expect(result.current.state.columnFilters).toEqual([{ id: "firstName", value: "ada" }]);
    expect(JSON.parse(window.localStorage.getItem("data-table") ?? "{}")).toEqual({});
    expect(search()).toBe("?firstName=ada");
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
