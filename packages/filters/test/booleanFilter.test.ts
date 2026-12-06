import { describe, expect, expectTypeOf, it } from "@effect/vitest";
import { booleanFilter, type Codec, type Filter, type FilterValue } from "@upsrt/filters";

describe("booleanFilter", () => {
  it("is linked to the column with the same id by default", () => {
    const filter = booleanFilter({ id: "active" });
    expect(filter.kind).toBe("boolean");
    expect(filter.id).toBe("active");
    expect(filter.columnId).toBe("active");
  });

  it("can be linked to another column", () => {
    expect(booleanFilter({ id: "onlyActive", column: "active" }).columnId).toBe("active");
  });

  it("infers its id and a boolean value", () => {
    const filter = booleanFilter({ id: "active" });
    expectTypeOf(filter).toEqualTypeOf<Filter<"active", boolean>>();
    expectTypeOf<FilterValue<typeof filter>>().toEqualTypeOf<boolean>();
  });

  describe("built-in codec", () => {
    const { codec } = booleanFilter({ id: "active" });

    it("saves true and false as words", () => {
      expect(codec.encode(true)).toBe("true");
      expect(codec.encode(false)).toBe("false");
    });

    it("restores the saved words", () => {
      expect(codec.decode("true")).toBe(true);
      expect(codec.decode("false")).toBe(false);
    });

    it("rejects any other saved text", () => {
      expect(() => codec.decode("1")).toThrow();
      expect(() => codec.decode("yes")).toThrow();
      expect(() => codec.decode("")).toThrow();
    });
  });

  it("accepts a replacement codec", () => {
    const digits: Codec<boolean> = { encode: (v) => (v ? "1" : "0"), decode: (raw) => raw === "1" };
    expect(booleanFilter({ id: "active", codec: digits }).codec).toBe(digits);
    // @ts-expect-error a boolean Filter's codec must handle booleans
    booleanFilter({ id: "active", codec: { encode: (v: string) => v, decode: (raw: string) => raw } });
  });

  describe("parse", () => {
    const { parse } = booleanFilter({ id: "active" });

    it("keeps true and false: false is a value, not an empty Filter", () => {
      expect(parse(true)).toBe(true);
      expect(parse(false)).toBe(false);
    });

    it("rejects values that are not booleans", () => {
      expect(parse(undefined)).toBeUndefined();
      expect(parse("true")).toBeUndefined();
      expect(parse(1)).toBeUndefined();
      expect(parse(null)).toBeUndefined();
    });
  });
});
