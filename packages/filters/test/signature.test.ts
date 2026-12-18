import { describe, expect, it } from "@effect/vitest";
import { dateFilter, dateRangeFilter, numericFilter, selectFilter, textFilter } from "@upsrt/filters";

describe("a Filter's signature", () => {
  it("is the same for two Filters declared the same way", () => {
    expect(numericFilter({ id: "age", max: 100 }).signature).toBe(numericFilter({ id: "age", max: 100 }).signature);
    expect(selectFilter({ id: "status", options: async () => ["active"] }).signature).toBe(
      selectFilter({ id: "status", options: async () => ["active"] }).signature,
    );
  });

  it("changes with the id, column, storage, bounds and options", () => {
    const base = numericFilter({ id: "age", max: 100 }).signature;
    expect(numericFilter({ id: "years", column: "age", max: 100 }).signature).not.toBe(base);
    expect(numericFilter({ id: "age", column: "years", max: 100 }).signature).not.toBe(base);
    expect(numericFilter({ id: "age", max: 100, storage: "localStorage" }).signature).not.toBe(base);
    expect(numericFilter({ id: "age", max: 40 }).signature).not.toBe(base);
    expect(selectFilter({ id: "s", options: ["a"] }).signature).not.toBe(selectFilter({ id: "s", options: ["a", "b"] }).signature);
    expect(dateRangeFilter({ id: "d", maxDays: 7 }).signature).not.toBe(dateRangeFilter({ id: "d", maxDays: 8 }).signature);
  });

  it("changes with the deps, not with an inline function's captured values", () => {
    const usersOf = (teamId: number) => selectFilter({ id: "user", options: async () => [`team-${teamId}`] });
    expect(usersOf(1).signature).toBe(usersOf(2).signature);
    const withDeps = (teamId: number) =>
      selectFilter({ id: "user", options: async () => [`team-${teamId}`], deps: [teamId] });
    expect(withDeps(1).signature).not.toBe(withDeps(2).signature);
    expect(withDeps(1).signature).toBe(withDeps(1).signature);
  });

  it("changes when the codec is swapped for another", () => {
    const lowerCase = { encode: (value: string) => value.toLowerCase(), decode: (raw: string) => raw };
    expect(textFilter({ id: "q", codec: lowerCase }).signature).not.toBe(textFilter({ id: "q" }).signature);
  });

  it("ignores the time of day of date bounds", () => {
    expect(dateFilter({ id: "d", max: new Date(2024, 0, 1, 9) }).signature).toBe(
      dateFilter({ id: "d", max: new Date(2024, 0, 1, 17) }).signature,
    );
  });
});
