import { describe, expect, expectTypeOf, it } from "@effect/vitest";
import { type Codec, type Filter, type FilterValue, type NumericRange, numericRangeFilter } from "@upsrt/filters";

describe("numericRangeFilter", () => {
  it("is linked to the column with the same id by default", () => {
    const filter = numericRangeFilter({ id: "salary" });
    expect(filter.kind).toBe("numericRange");
    expect(filter.columnId).toBe("salary");
    expect(numericRangeFilter({ id: "pay", column: "salary" }).columnId).toBe("salary");
  });

  it("infers its id and a [from, to] value", () => {
    const filter = numericRangeFilter({ id: "salary" });
    expectTypeOf(filter).toEqualTypeOf<Filter<"salary", NumericRange>>();
    expectTypeOf<FilterValue<typeof filter>>().toEqualTypeOf<readonly [number, number]>();
  });

  describe("built-in codec", () => {
    const { codec, parse } = numericRangeFilter({ id: "salary" });

    it("saves both ends separated by a comma and restores them", () => {
      expect(codec.encode([50000, 80000])).toBe("50000,80000");
      expect(codec.decode("50000,80000")).toEqual([50000, 80000]);
      expect(codec.encode([-2.5, -1])).toBe("-2.5,-1");
      expect(codec.decode("-2.5,-1")).toEqual([-2.5, -1]);
    });

    it("restores a malformed saved string as no value", () => {
      for (const raw of ["", "1", "1,", ",2", "1,2,3", "a,b"]) expect(parse(codec.decode(raw))).toBeUndefined();
    });
  });

  it("accepts a replacement codec", () => {
    const dash: Codec<NumericRange> = {
      encode: ([from, to]) => `${from}-${to}`,
      decode: (raw) => {
        const [from = "", to = ""] = raw.split("-");
        return [Number(from), Number(to)];
      },
    };
    expect(numericRangeFilter({ id: "salary", codec: dash }).codec).toBe(dash);
    // @ts-expect-error a numeric range Filter's codec must handle [from, to] pairs
    numericRangeFilter({ id: "salary", codec: { encode: (v: number) => String(v), decode: Number } });
  });

  describe("parse", () => {
    it("keeps an ordered pair of numbers", () => {
      const { parse } = numericRangeFilter({ id: "salary" });
      expect(parse([50000, 80000])).toEqual([50000, 80000]);
      expect(parse([7, 7])).toEqual([7, 7]);
    });

    it("puts a reversed range back in order", () => {
      expect(numericRangeFilter({ id: "salary" }).parse([80000, 50000])).toEqual([50000, 80000]);
    });

    it("rejects anything but a pair of finite numbers", () => {
      const { parse } = numericRangeFilter({ id: "salary" });
      expect(parse(undefined)).toBeUndefined();
      expect(parse([])).toBeUndefined();
      expect(parse([1])).toBeUndefined();
      expect(parse([1, 2, 3])).toBeUndefined();
      expect(parse(["1", "2"])).toBeUndefined();
      expect(parse([1, Number.NaN])).toBeUndefined();
      expect(parse({ min: 1, max: 2 })).toBeUndefined();
    });

    it("rejects a range with an end outside min and max instead of clamping it", () => {
      const { parse } = numericRangeFilter({ id: "salary", min: 0, max: 100 });
      expect(parse([0, 100])).toEqual([0, 100]);
      expect(parse([-1, 50])).toBeUndefined();
      expect(parse([50, 101])).toBeUndefined();
      expect(parse([101, 50])).toBeUndefined();
    });

    it("rejects a range with an end between two steps", () => {
      const { parse } = numericRangeFilter({ id: "salary", min: 0, step: 1000 });
      expect(parse([2000, 5000])).toEqual([2000, 5000]);
      expect(parse([2000, 5500])).toBeUndefined();
    });
  });
});
