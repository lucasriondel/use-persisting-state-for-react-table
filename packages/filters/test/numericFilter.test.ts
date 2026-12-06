import { describe, expect, expectTypeOf, it } from "@effect/vitest";
import { type Codec, type Filter, type FilterValue, numericFilter } from "@upsrt/filters";

describe("numericFilter", () => {
  it("is linked to the column with the same id by default", () => {
    const filter = numericFilter({ id: "age" });
    expect(filter.kind).toBe("numeric");
    expect(filter.columnId).toBe("age");
    expect(numericFilter({ id: "years", column: "age" }).columnId).toBe("age");
  });

  it("infers its id and a number value", () => {
    const filter = numericFilter({ id: "age" });
    expectTypeOf(filter).toEqualTypeOf<Filter<"age", number>>();
    expectTypeOf<FilterValue<typeof filter>>().toEqualTypeOf<number>();
  });

  describe("built-in codec", () => {
    const { codec, parse } = numericFilter({ id: "age" });

    it("saves the number as digits and restores it", () => {
      expect(codec.encode(36)).toBe("36");
      expect(codec.decode("36")).toBe(36);
      expect(codec.encode(-2.5)).toBe("-2.5");
      expect(codec.decode("-2.5")).toBe(-2.5);
    });

    it("restores an empty or non-numeric saved string as no value", () => {
      expect(parse(codec.decode(""))).toBeUndefined();
      expect(parse(codec.decode(" "))).toBeUndefined();
      expect(parse(codec.decode("abc"))).toBeUndefined();
      expect(parse(codec.decode("Infinity"))).toBeUndefined();
    });
  });

  it("accepts a replacement codec", () => {
    const hex: Codec<number> = { encode: (v) => v.toString(16), decode: (raw) => Number.parseInt(raw, 16) };
    expect(numericFilter({ id: "age", codec: hex }).codec).toBe(hex);
    // @ts-expect-error a numeric Filter's codec must handle numbers
    numericFilter({ id: "age", codec: { encode: (v: string) => v, decode: (raw: string) => raw } });
  });

  describe("parse", () => {
    it("keeps a finite number", () => {
      const { parse } = numericFilter({ id: "age" });
      expect(parse(36)).toBe(36);
      expect(parse(0)).toBe(0);
      expect(parse(-1.5)).toBe(-1.5);
    });

    it("treats NaN, an empty input's value, as no value", () => {
      expect(numericFilter({ id: "age" }).parse(Number.NaN)).toBeUndefined();
    });

    it("rejects values that are not numbers, even numeric strings", () => {
      const { parse } = numericFilter({ id: "age" });
      expect(parse("36")).toBeUndefined();
      expect(parse(undefined)).toBeUndefined();
      expect(parse(Number.POSITIVE_INFINITY)).toBeUndefined();
    });

    it("rejects a value outside min and max instead of clamping it", () => {
      const { parse } = numericFilter({ id: "age", min: 18, max: 65 });
      expect(parse(18)).toBe(18);
      expect(parse(65)).toBe(65);
      expect(parse(17)).toBeUndefined();
      expect(parse(66)).toBeUndefined();
    });

    it("accepts a bound on one side only", () => {
      expect(numericFilter({ id: "age", min: 0 }).parse(1e9)).toBe(1e9);
      expect(numericFilter({ id: "age", min: 0 }).parse(-1)).toBeUndefined();
      expect(numericFilter({ id: "age", max: 0 }).parse(-1e9)).toBe(-1e9);
      expect(numericFilter({ id: "age", max: 0 }).parse(1)).toBeUndefined();
    });
  
    it("rejects a value between two steps, counted from min", () => {
      const { parse } = numericFilter({ id: "price", min: 5, step: 10 });
      expect(parse(5)).toBe(5);
      expect(parse(25)).toBe(25);
      expect(parse(20)).toBeUndefined();
    });

    it("counts steps from 0 when there is no min", () => {
      const { parse } = numericFilter({ id: "price", step: 5 });
      expect(parse(-15)).toBe(-15);
      expect(parse(12)).toBeUndefined();
    });

    it("accepts decimal steps despite floating point rounding", () => {
      const { parse } = numericFilter({ id: "rate", step: 0.1 });
      expect(parse(0.3)).toBe(0.3);
      expect(parse(1.7)).toBe(1.7);
      expect(parse(0.35)).toBeUndefined();
    });
  });
});
