import { act, cleanup, render, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it } from "@effect/vitest";
import { type AnyFilter, type Codec, type FilterStatus, numericFilter, selectFilter, textFilter } from "@upsrt/filters";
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

describe("useTableState with Filters declared inline", () => {
  const search = () => decodeURIComponent(window.location.search);

  it("follows a change to a Filter's settings", () => {
    visit("?age=50");
    const { result, rerender } = renderHook(
      ({ max }: { max: number }) => useTableState({ filters: [numericFilter({ id: "age", max })] }),
      { initialProps: { max: 100 } },
    );
    expect(result.current.state.columnFilters).toEqual([{ id: "age", value: 50 }]);
    rerender({ max: 40 });
    expect(result.current.state.columnFilters).toEqual([]);
    expect(search()).toBe("");
  });

  it("follows a Filter's codec when it is swapped for another", () => {
    visit("?q=ADA");
    const upperCase: Codec<string> = { encode: (value) => value.toUpperCase(), decode: (raw) => raw.toUpperCase() };
    const asIs: Codec<string> = { encode: (value) => value, decode: (raw) => raw.toLowerCase() };
    const { result, rerender } = renderHook(
      ({ codec }: { codec: Codec<string> }) => useTableState({ filters: [textFilter({ id: "q", codec })] }),
      { initialProps: { codec: upperCase } },
    );
    expect(result.current.state.columnFilters).toEqual([{ id: "q", value: "ADA" }]);
    rerender({ codec: asIs });
    expect(result.current.state.columnFilters).toEqual([{ id: "q", value: "ada" }]);
  });

  it("follows a change to a Filter's static options", () => {
    visit("?status=archived");
    const { result, rerender } = renderHook(
      ({ options }: { options: ReadonlyArray<string> }) => useTableState({ filters: [selectFilter({ id: "status", options })] }),
      { initialProps: { options: ["active", "archived"] } },
    );
    expect(result.current.state.columnFilters).toEqual([{ id: "status", value: "archived" }]);
    rerender({ options: ["active"] });
    expect(result.current.state.columnFilters).toEqual([]);
  });

  it("calls an inline async Resolver once across renders", async () => {
    let calls = 0;
    const { result, rerender } = renderHook(() =>
      useTableState({
        filters: [
          selectFilter({
            id: "status",
            options: async () => {
              calls += 1;
              return ["active"];
            },
          }),
        ],
      }),
    );
    await act(async () => {});
    rerender();
    await act(async () => {});
    expect(result.current.filterStatus).toEqual({ status: "ready" });
    expect(calls).toBe(1);
  });
});

describe("useTableState in a render React discards", () => {
  const search = () => decodeURIComponent(window.location.search);
  const never = new Promise<never>(() => {});

  /**
   * Renders the hook with `committed` Filters, then renders it with
   * `discarded` ones in a transition that suspends forever, so React discards
   * that render. Returns the committed render's table state.
   */
  const renderDiscarding = async (committed: ReadonlyArray<AnyFilter>, discarded: ReadonlyArray<AnyFilter>) => {
    let latest: ReturnType<typeof useTableState> | undefined;
    let show: (filters: ReadonlyArray<AnyFilter>) => void = () => {};
    const Suspend = ({ when }: { when: boolean }) => (when ? React.use(never) : null);
    const Table = () => {
      const [filters, setFilters] = React.useState(committed);
      show = setFilters;
      const tableState = useTableState({ filters });
      // The committed render's state only.
      React.useEffect(() => {
        latest = tableState;
      });
      return <Suspend when={filters === discarded} />;
    };
    render(
      <React.Suspense fallback={null}>
        <Table />
      </React.Suspense>,
    );
    await act(async () => React.startTransition(() => show(discarded)));
    return () => latest as ReturnType<typeof useTableState>;
  };

  // Loading: its saved value stays in the URL, unapplied.
  const loading = [textFilter({ id: "firstName" }), selectFilter({ id: "status", options: () => never })];

  it("does not act on what a discarded render read from storage", async () => {
    visit("?status=archived");
    // Would drop the saved value.
    const dropping = [textFilter({ id: "firstName" }), selectFilter({ id: "status", column: "state", options: ["active"] })];
    const latest = await renderDiscarding(loading, dropping);
    act(() => latest().onColumnFiltersChange([{ id: "firstName", value: "ada" }]));
    expect(search()).toBe("?status=archived&firstName=ada");
  });

  it("builds a change on the committed column filters, not on a discarded render's", async () => {
    visit("?status=archived");
    // Would show the saved value in the "state" column.
    const showing = [textFilter({ id: "firstName" }), selectFilter({ id: "status", column: "state", options: ["archived"] })];
    const latest = await renderDiscarding(loading, showing);
    act(() => latest().onColumnFiltersChange((previous) => [...previous, { id: "firstName", value: "ada" }]));
    expect(latest().state.columnFilters).toEqual([{ id: "firstName", value: "ada" }]);
  });
});
