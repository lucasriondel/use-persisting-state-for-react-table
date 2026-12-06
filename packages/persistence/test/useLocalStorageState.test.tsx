import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "@effect/vitest";
import { renderToString } from "react-dom/server";
import { type Codec, useLocalStorageState } from "@upsrt/persistence";

type Prefs = { q?: string; page?: number };

const saved = (key: string) => {
  const raw = window.localStorage.getItem(key);
  return raw === null ? null : JSON.parse(raw);
};

/** What the browser does in this tab when another tab changes local storage. */
const changeFromOtherTab = (key: string | null, value: string | null) => {
  act(() => {
    if (key === null) window.localStorage.clear();
    else if (value === null) window.localStorage.removeItem(key);
    else window.localStorage.setItem(key, value);
    window.dispatchEvent(new StorageEvent("storage", { key, newValue: value, storageArea: window.localStorage }));
  });
};

const isoDay: Codec<Date> = {
  encode: (date) => date.toISOString().slice(0, 10),
  decode: (raw) => new Date(`${raw}T00:00:00.000Z`),
};

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  window.localStorage.clear();
});

describe("useLocalStorageState", () => {
  it("starts from the defaults when nothing is saved", () => {
    const { result } = renderHook(() => useLocalStorageState<Prefs>({ q: "none" }, { key: "prefs" }));
    expect(result.current[0]).toEqual({ q: "none" });
  });

  it("reads values saved under its key over the defaults", () => {
    window.localStorage.setItem("prefs", JSON.stringify({ page: "3" }));
    const { result } = renderHook(() => useLocalStorageState<Prefs>({ q: "none" }, { key: "prefs" }));
    expect(result.current[0]).toEqual({ q: "none", page: 3 });
  });

  it("ignores saved data that is not an object of entries", () => {
    window.localStorage.setItem("prefs", "[1, 2");
    const { result } = renderHook(() => useLocalStorageState<Prefs>({ q: "none" }, { key: "prefs" }));
    expect(result.current[0]).toEqual({ q: "none" });
  });

  it("saves updates under its key, without the values equal to their default", () => {
    const { result } = renderHook(() => useLocalStorageState<Prefs>({ q: "none" }, { key: "prefs" }));
    act(() => result.current[1].patch({ q: "none", page: 2 }));
    expect(result.current[0]).toEqual({ q: "none", page: 2 });
    expect(saved("prefs")).toEqual({ page: "2" });
  });

  it("removes its key once every value is back to its default", () => {
    window.localStorage.setItem("prefs", JSON.stringify({ page: "3" }));
    const { result } = renderHook(() => useLocalStorageState<Prefs>({}, { key: "prefs" }));
    act(() => result.current[1].clear());
    expect(result.current[0]).toEqual({});
    expect(window.localStorage.getItem("prefs")).toBeNull();
  });

  it("round-trips values through the key's codec", () => {
    const { result } = renderHook(() =>
      useLocalStorageState<{ from?: Date }>(undefined, { key: "range", codecs: { from: isoDay } }),
    );
    act(() => result.current[1].set("from", new Date("2026-03-01T00:00:00.000Z")));
    expect(saved("range")).toEqual({ from: "2026-03-01" });
    const reloaded = renderHook(() =>
      useLocalStorageState<{ from?: Date }>(undefined, { key: "range", codecs: { from: isoDay } }),
    );
    expect(reloaded.result.current[0].from?.toISOString()).toBe("2026-03-01T00:00:00.000Z");
  });

  it("keeps two hooks on the same key in sync", () => {
    const first = renderHook(() => useLocalStorageState<Prefs>({}, { key: "prefs" }));
    const second = renderHook(() => useLocalStorageState<Prefs>({}, { key: "prefs" }));
    const other = renderHook(() => useLocalStorageState<Prefs>({}, { key: "other" }));
    act(() => first.result.current[1].set("page", 2));
    expect(second.result.current[0]).toEqual({ page: 2 });
    expect(other.result.current[0]).toEqual({});
  });

  it("follows changes made to its key in another tab", () => {
    const { result } = renderHook(() => useLocalStorageState<Prefs>({ page: 1 }, { key: "prefs" }));
    changeFromOtherTab("prefs", JSON.stringify({ page: "4" }));
    expect(result.current[0]).toEqual({ page: 4 });
    changeFromOtherTab("unrelated", "x");
    expect(result.current[0]).toEqual({ page: 4 });
    changeFromOtherTab(null, null);
    expect(result.current[0]).toEqual({ page: 1 });
  });

  it("does not write or notify when nothing changes", () => {
    let renders = 0;
    const { result } = renderHook(() => {
      renders += 1;
      return useLocalStorageState<Prefs>({ page: 1 }, { key: "prefs" });
    });
    const before = renders;
    act(() => result.current[1].set("page", 1));
    expect(renders).toBe(before);
    expect(window.localStorage.getItem("prefs")).toBeNull();
  });

  it("keeps working in memory when local storage cannot be used", () => {
    const unavailable = () => {
      throw new DOMException("denied", "SecurityError");
    };
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(unavailable);
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(unavailable);
    vi.spyOn(Storage.prototype, "removeItem").mockImplementation(unavailable);
    const first = renderHook(() => useLocalStorageState<Prefs>({}, { key: "blocked" }));
    const second = renderHook(() => useLocalStorageState<Prefs>({}, { key: "blocked" }));
    act(() => first.result.current[1].set("page", 2));
    expect(second.result.current[0]).toEqual({ page: 2 });
    act(() => first.result.current[1].clear());
    expect(second.result.current[0]).toEqual({});
  });

  it("renders the defaults on the server", () => {
    window.localStorage.setItem("prefs", JSON.stringify({ q: '"shoes"' }));
    const Probe = () => <>{useLocalStorageState<Prefs>({ q: "none" }, { key: "prefs" })[0].q}</>;
    expect(renderToString(<Probe />)).toBe("none");
  });
});
