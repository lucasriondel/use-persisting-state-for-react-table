import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it } from "@effect/vitest";
import { selectFilter } from "@upsrt/filters";
import { useTableState } from "@upsrt/react-table";

const visit = (search: string) => window.history.replaceState(null, "", `/${search}`);
const search = () => decodeURIComponent(window.location.search);

afterEach(() => {
  cleanup();
  visit("");
});

describe("useTableState with an inline Resolver reading a changing variable", () => {
  const usersByTeam: Record<number, ReadonlyArray<string>> = { 1: ["ada"], 2: ["bob"] };

  const renderTeam = (deps: boolean) => {
    const calls: Array<number> = [];
    const fetchUsers = async (teamId: number) => {
      calls.push(teamId);
      return usersByTeam[teamId] ?? [];
    };
    const hook = renderHook(
      ({ teamId }: { teamId: number }) =>
        useTableState({
          filters: [
            selectFilter({ id: "user", options: () => fetchUsers(teamId), ...(deps ? { deps: [teamId] } : {}) }),
          ],
        }),
      { initialProps: { teamId: 1 } },
    );
    return { ...hook, calls };
  };

  it("follows the variable listed in deps", async () => {
    visit("?user=ada");
    const { result, rerender, calls } = renderTeam(true);
    await act(async () => {});
    expect(result.current.state.columnFilters).toEqual([{ id: "user", value: "ada" }]);

    rerender({ teamId: 2 });
    await act(async () => {});
    expect(result.current.filterStatus).toEqual({ user: "ready" });
    act(() => result.current.onColumnFiltersChange([{ id: "user", value: "bob" }]));
    expect(search()).toBe("?user=bob");
    expect(result.current.state.columnFilters).toEqual([{ id: "user", value: "bob" }]);

    // Same deps: the Resolver is not called again.
    rerender({ teamId: 2 });
    await act(async () => {});
    expect(calls).toEqual([1, 2]);
  });

  it("keeps the first Filter when the variable is not listed in deps", async () => {
    const { result, rerender, calls } = renderTeam(false);
    await act(async () => {});
    rerender({ teamId: 2 });
    await act(async () => {});
    act(() => result.current.onColumnFiltersChange([{ id: "user", value: "bob" }]));
    expect(search()).toBe("");
    expect(calls).toEqual([1]);
  });
});
