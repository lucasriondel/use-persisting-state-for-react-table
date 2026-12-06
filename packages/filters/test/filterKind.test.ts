import { describe, expect, expectTypeOf, it } from "@effect/vitest";
import { type FilterKind, textFilter } from "@upsrt/filters";

describe("a Filter's kind", () => {
  it("is one of the factory kinds, not any string", () => {
    const filter = textFilter({ id: "q" });
    expectTypeOf(filter.kind).toEqualTypeOf<FilterKind>();
    expectTypeOf<"text" | "select" | "custom">().toExtend<FilterKind>();
    expectTypeOf<"unknown">().not.toExtend<FilterKind>();
    expect(filter.kind).toBe("text");
  });
});
