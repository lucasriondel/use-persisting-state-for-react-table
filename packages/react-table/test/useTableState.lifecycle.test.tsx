import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it } from "@effect/vitest";
import { type AnyFilter, type FilterStatus, selectFilter } from "@upsrt/filters";
import { useTableState } from "@upsrt/react-table";
import * as React from "react";

const visit = (search: string) => window.history.replaceState(null, "", `/${search}`);

afterEach(() => {
  cleanup();
  visit("");
});

describe("useTableState across the render lifecycle", () => {
  it("re-renders a Filter whose options load between its render and its effects", async () => {
    // A Filter whose async Resolver settles after the hook rendered "loading",
    // but before its effects run.
    let status: FilterStatus = "loading";
    const base = selectFilter({ id: "status", options: ["active"] });
    const filter: AnyFilter = { ...base, status: () => status, settled: () => Promise.resolve() };
    const settleBeforeEffects = ({ children }: { children: React.ReactNode }) => {
      React.useLayoutEffect(() => {
        status = "ready";
      }, []);
      return children;
    };
    const filters = [filter];
    const { result } = renderHook(() => useTableState({ filters }), { wrapper: settleBeforeEffects });
    await act(async () => {});
    expect(result.current.filterStatus).toEqual({ status: "ready" });
  });
});
