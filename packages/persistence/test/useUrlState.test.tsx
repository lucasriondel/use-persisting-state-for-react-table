import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it } from "@effect/vitest";
import { renderToString } from "react-dom/server";
import { type Codec, useUrlState } from "@upsrt/persistence";

const visit = (search: string) => window.history.replaceState(null, "", `/${search}`);
const search = () => decodeURIComponent(window.location.search);

const back = async () => {
  await act(async () => {
    const navigated = new Promise((resolve) => window.addEventListener("popstate", resolve, { once: true }));
    window.history.back();
    await navigated;
  });
};

const csv: Codec<string[]> = {
  encode: (values) => values.join(","),
  decode: (raw) => raw.split(","),
};

type Search = { q?: string; page?: number };

afterEach(() => {
  cleanup();
  visit("");
});

describe("useUrlState", () => {
  it("starts from the defaults when the URL has no value", () => {
    const { result } = renderHook(() => useUrlState({ q: "none" }));
    expect(result.current[0]).toEqual({ q: "none" });
  });

  it("accepts defaults from a function", () => {
    const { result } = renderHook(() => useUrlState(() => ({ q: "none" })));
    expect(result.current[0]).toEqual({ q: "none" });
  });

  it("starts empty without defaults", () => {
    const { result } = renderHook(() => useUrlState());
    expect(result.current[0]).toEqual({});
  });

  it("reads JSON values saved in the URL over the defaults", () => {
    visit("?q=%22shoes%22&page=3");
    const { result } = renderHook(() => useUrlState<Search>({ q: "none" }));
    expect(result.current[0]).toEqual({ q: "shoes", page: 3 });
  });

  it("ignores a saved value its codec cannot decode", () => {
    visit("?q=not-json&page=2");
    const { result } = renderHook(() => useUrlState<Search>({ q: "none" }));
    expect(result.current[0]).toEqual({ q: "none", page: 2 });
  });

  it("sets one key in the state and in the URL", () => {
    const { result } = renderHook(() => useUrlState<Search>({ q: "none" }));
    act(() => result.current[1].set("page", 4));
    expect(result.current[0]).toEqual({ q: "none", page: 4 });
    expect(search()).toBe("?page=4");
  });

  it("keeps values equal to their default out of the URL", () => {
    visit("?q=%22shoes%22");
    const { result } = renderHook(() => useUrlState<Search>({ q: "none" }));
    act(() => result.current[1].set("q", "none"));
    expect(result.current[0]).toEqual({ q: "none" });
    expect(search()).toBe("");
  });

  it("saves values through the key's codec", () => {
    const { result } = renderHook(() =>
      useUrlState<{ tags?: string[] }>({}, { codecs: { tags: csv } }),
    );
    act(() => result.current[1].set("tags", ["a", "b"]));
    expect(search()).toBe("?tags=a,b");
    expect(result.current[0]).toEqual({ tags: ["a", "b"] });
  });

  it("patches several keys, leaving the others unchanged", () => {
    visit("?q=%22shoes%22");
    const { result } = renderHook(() => useUrlState<Search & { size?: string }>());
    act(() => result.current[1].patch({ page: 2, size: "xl" }));
    expect(result.current[0]).toEqual({ q: "shoes", page: 2, size: "xl" });
  });

  it("resets removed keys to their defaults", () => {
    visit("?q=%22shoes%22&page=3");
    const { result } = renderHook(() => useUrlState<Search>({ q: "none" }));
    act(() => result.current[1].remove("q", "page"));
    expect(result.current[0]).toEqual({ q: "none" });
    expect(search()).toBe("");
  });

  it("replaces the whole state, from a value or from the previous state", () => {
    visit("?q=%22shoes%22&page=3");
    const { result } = renderHook(() => useUrlState<Search>({ q: "none" }));
    act(() => result.current[1].setState({ page: 5 }));
    expect(result.current[0]).toEqual({ q: "none", page: 5 });
    act(() => result.current[1].setState((previous) => ({ ...previous, page: (previous.page ?? 0) + 1 })));
    expect(result.current[0]).toEqual({ q: "none", page: 6 });
  });

  it("applies successive updates made in one event on top of each other", () => {
    const { result } = renderHook(() => useUrlState<{ page: number }>({ page: 1 }));
    act(() => {
      result.current[1].setState((previous) => ({ page: previous.page + 1 }));
      result.current[1].setState((previous) => ({ page: previous.page + 1 }));
    });
    expect(result.current[0]).toEqual({ page: 3 });
  });

  it("clears every key back to its default and leaves other params alone", () => {
    visit("?q=%22shoes%22&f.page=3&other=x");
    const { result } = renderHook(() => useUrlState<Search>({ page: 1 }, { namespace: "f" }));
    act(() => result.current[1].clear());
    expect(result.current[0]).toEqual({ page: 1 });
    expect(search()).toBe("?q=\"shoes\"&other=x");
  });

  it("clears only its declared keys without a namespace", () => {
    visit("?utm_source=x&tab=2&page=3&tags=a,b");
    const { result } = renderHook(() => useUrlState<Search & { tags?: string[] }>({ page: 1 }, { codecs: { tags: csv } }));
    act(() => result.current[1].clear());
    expect(result.current[0]).toEqual({ page: 1, tab: 2 });
    expect(search()).toBe("?utm_source=x&tab=2");
  });

  it("replaces the state without touching other params when it has no namespace", () => {
    visit("?utm_source=x&tab=2&page=3");
    const { result } = renderHook(() => useUrlState<Search>({ page: 1, q: "none" }));
    act(() => result.current[1].setState({ q: "hat" }));
    expect(search()).toBe("?utm_source=x&tab=2&q=\"hat\"");
    act(() => result.current[1].setState((previous) => ({ ...previous, page: 4 })));
    expect(search()).toBe("?utm_source=x&tab=2&q=\"hat\"&page=4");
  });

  it("reads and writes only its namespace's params", () => {
    visit("?page=9&f.page=3");
    const { result } = renderHook(() => useUrlState<Search>({}, { namespace: "f" }));
    expect(result.current[0]).toEqual({ page: 3 });
    act(() => result.current[1].set("q", "hat"));
    expect(search()).toBe("?page=9&f.page=3&f.q=\"hat\"");
  });

  it("reads saved values again when its codecs or defaults change", () => {
    visit("?tags=a,b");
    const { result, rerender } = renderHook(
      ({ codecs, defaults }: { codecs: { tags?: Codec<string[]> }; defaults: { page?: number } }) =>
        useUrlState<{ tags?: string[]; page?: number }>(defaults, { codecs }),
      { initialProps: { codecs: {}, defaults: {} } },
    );
    expect(result.current[0]).toEqual({});
    rerender({ codecs: { tags: csv }, defaults: {} });
    expect(result.current[0]).toEqual({ tags: ["a", "b"] });
    rerender({ codecs: { tags: csv }, defaults: { page: 1 } });
    expect(result.current[0]).toEqual({ tags: ["a", "b"], page: 1 });
  });

  it("keeps two hooks on the same params in sync", () => {
    const first = renderHook(() => useUrlState<Search>());
    const second = renderHook(() => useUrlState<Search>());
    act(() => first.result.current[1].set("page", 2));
    expect(second.result.current[0]).toEqual({ page: 2 });
  });

  it("does not write or notify when nothing changes", () => {
    let renders = 0;
    const { result } = renderHook(() => {
      renders += 1;
      return useUrlState<Search>({ page: 1 });
    });
    const before = renders;
    act(() => result.current[1].set("page", 1));
    expect(renders).toBe(before);
  });

  it("replaces the history entry by default", () => {
    const { result } = renderHook(() => useUrlState<Search>());
    const length = window.history.length;
    act(() => result.current[1].set("page", 2));
    expect(window.history.length).toBe(length);
  });

  it("follows back navigation when writes push history entries", async () => {
    const { result } = renderHook(() => useUrlState<Search>({ page: 1 }, { history: "push" }));
    const length = window.history.length;
    act(() => result.current[1].set("page", 2));
    expect(window.history.length).toBe(length + 1);
    await back();
    expect(result.current[0]).toEqual({ page: 1 });
  });

  it("renders the defaults on the server", () => {
    visit("?q=%22shoes%22");
    const Probe = () => <>{useUrlState<Search>({ q: "none" })[0].q}</>;
    expect(renderToString(<Probe />)).toBe("none");
  });
});
