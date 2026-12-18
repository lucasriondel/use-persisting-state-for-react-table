import { afterEach, describe, expect, it, vi } from "@effect/vitest";
import { localStorageStore } from "../src/local-storage/localStorageStore.ts";

const quotaExceeded = () => {
  throw new DOMException("The quota has been exceeded.", "QuotaExceededError");
};

afterEach(() => {
  vi.restoreAllMocks();
  window.localStorage.clear();
});

describe("localStorageStore", () => {
  it("reads back a write that local storage refused while getItem still works", () => {
    window.localStorage.setItem("full", JSON.stringify({ q: "old" }));
    const setItem = vi.spyOn(Storage.prototype, "setItem").mockImplementation(quotaExceeded);
    const store = localStorageStore("full");

    store.write({ q: "new" });

    expect(store.read(store.getSnapshot())).toEqual({ q: "new" });
    expect(window.localStorage.getItem("full")).toBe(JSON.stringify({ q: "old" }));

    store.write({ page: "2" });
    expect(store.read(store.getSnapshot())).toEqual({ q: "new", page: "2" });

    setItem.mockRestore();
    store.write({ page: "3" });
    expect(JSON.parse(window.localStorage.getItem("full") ?? "null")).toEqual({ q: "new", page: "3" });
    expect(store.read(store.getSnapshot())).toEqual({ q: "new", page: "3" });
  });

  it("reads string entries when other values under the key are not strings", () => {
    window.localStorage.setItem("data-table", JSON.stringify({ pageSize: 20, email: "bob" }));
    const store = localStorageStore("data-table");
    expect(store.read(store.getSnapshot())).toEqual({ email: "bob" });
  });

  it("keeps values that are not strings when writing entries", () => {
    window.localStorage.setItem("data-table", JSON.stringify({ pageSize: 20, sorting: [{ id: "a" }], email: "bob" }));
    const store = localStorageStore("data-table");

    store.write({ email: undefined, q: "x" });

    expect(JSON.parse(window.localStorage.getItem("data-table") ?? "null")).toEqual({
      pageSize: 20,
      sorting: [{ id: "a" }],
      q: "x",
    });
  });
});
