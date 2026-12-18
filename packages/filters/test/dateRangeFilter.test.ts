import { describe, expect, expectTypeOf, it } from "@effect/vitest";
import { type Codec, type DateRange, dateRangeFilter, type Filter, type FilterValue } from "@upsrt/filters";
import { inTimeZones } from "./timeZones.ts";

const day = (year: number, month: number, date: number) => new Date(year, month - 1, date);

describe("dateRangeFilter", () => {
  it("is linked to the column with the same id by default", () => {
    const filter = dateRangeFilter({ id: "hiringDate" });
    expect(filter.columnId).toBe("hiringDate");
    expect(filter.kind).toBe("dateRange");
    expect(dateRangeFilter({ id: "hired", column: "hiringDate" }).columnId).toBe("hiringDate");
  });

  it("infers its id and a DateRange value", () => {
    const filter = dateRangeFilter({ id: "hiringDate" });
    expectTypeOf(filter).toEqualTypeOf<Filter<"hiringDate", DateRange>>();
    expectTypeOf<FilterValue<typeof filter>>().toEqualTypeOf<DateRange>();
    expectTypeOf<DateRange>().toEqualTypeOf<{ readonly from?: Date | undefined; readonly to?: Date | undefined }>();
  });

  it("takes a date picker's range as is", () => {
    // The shape react-day-picker hands out.
    const picked: { from: Date | undefined; to?: Date | undefined } = { from: day(2024, 1, 1), to: undefined };
    expectTypeOf(picked).toExtend<DateRange>();
  });

  describe("built-in codec", () => {
    const { codec } = dateRangeFilter({ id: "r" });

    inTimeZones((timeZone) => {
      it(`saves both days as "from..to", in ${timeZone}`, () => {
        expect(codec.encode({ from: day(2024, 1, 1), to: day(2024, 1, 31) })).toBe("2024-01-01..2024-01-31");
      });

      it(`restores both days at local midnight, in ${timeZone}`, () => {
        expect(codec.decode("2024-03-10..2024-11-03")).toEqual({ from: day(2024, 3, 10), to: day(2024, 11, 3) });
      });
    });

    it("leaves an open end empty", () => {
      expect(codec.encode({ from: day(2024, 1, 1) })).toBe("2024-01-01..");
      expect(codec.encode({ from: undefined, to: day(2024, 1, 31) })).toBe("..2024-01-31");
      expect(codec.decode("2024-01-01..")).toEqual({ from: day(2024, 1, 1) });
      expect(codec.decode("..2024-01-31")).toEqual({ to: day(2024, 1, 31) });
    });

    it("rejects text that is not a range of calendar days", () => {
      for (const raw of ["", "2024-01-01", "2024-01-01..2024-02-30", "2024-01-01/2024-01-31", "a..b", "1..2..3"]) {
        expect(() => codec.decode(raw)).toThrow();
      }
    });
  });

  it("accepts a replacement codec", () => {
    const json: Codec<DateRange> = { encode: (v) => JSON.stringify(v), decode: (raw) => JSON.parse(raw) };
    expect(dateRangeFilter({ id: "r", codec: json }).codec).toBe(json);
    // @ts-expect-error a date range Filter's codec must handle date ranges
    dateRangeFilter({ id: "r", codec: { encode: (v: Date) => v.toISOString(), decode: (raw: string) => new Date(raw) } });
  });

  describe("parse", () => {
    const { parse } = dateRangeFilter({ id: "r" });

    it("keeps a range, each end at the start of its day", () => {
      expect(parse({ from: new Date(2024, 0, 1, 9), to: new Date(2024, 0, 31, 18) })).toEqual({
        from: day(2024, 1, 1),
        to: day(2024, 1, 31),
      });
    });

    it("keeps a range with one open end, without the open key", () => {
      const fromOnly = parse({ from: day(2024, 1, 1), to: undefined });
      expect(fromOnly).toEqual({ from: day(2024, 1, 1) });
      expect(fromOnly && "to" in fromOnly).toBe(false);
      expect(parse({ to: day(2024, 1, 31) })).toEqual({ to: day(2024, 1, 31) });
    });

    it("keeps a range of a single day", () => {
      expect(parse({ from: day(2024, 1, 1), to: new Date(2024, 0, 1, 12) })).toEqual({
        from: day(2024, 1, 1),
        to: day(2024, 1, 1),
      });
    });

    it("treats a range with no end as no value", () => {
      expect(parse({})).toBeUndefined();
      expect(parse({ from: undefined, to: undefined })).toBeUndefined();
    });

    it("drops a range that ends before it starts", () => {
      expect(parse({ from: day(2024, 1, 31), to: day(2024, 1, 1) })).toBeUndefined();
    });

    it("rejects values that are not ranges of valid dates", () => {
      for (const value of [undefined, null, "2024-01-01..", day(2024, 1, 1), [day(2024, 1, 1), day(2024, 1, 2)]]) {
        expect(parse(value)).toBeUndefined();
      }
      expect(parse({ from: new Date(Number.NaN) })).toBeUndefined();
      expect(parse({ from: "2024-01-01" })).toBeUndefined();
    });

    describe("with bounds", () => {
      const { parse: bounded } = dateRangeFilter({ id: "r", min: day(2024, 1, 1), max: new Date(2024, 11, 31, 12) });

      it("keeps ranges within the bounds, bounds included", () => {
        expect(bounded({ from: day(2024, 1, 1), to: day(2024, 12, 31) })).toEqual({
          from: day(2024, 1, 1),
          to: day(2024, 12, 31),
        });
      });

      it("drops ranges with an end outside the bounds", () => {
        expect(bounded({ from: day(2023, 12, 31), to: day(2024, 1, 5) })).toBeUndefined();
        expect(bounded({ from: day(2024, 12, 1), to: day(2025, 1, 1) })).toBeUndefined();
        expect(bounded({ from: day(2025, 1, 1) })).toBeUndefined();
        expect(bounded({ to: day(2023, 12, 31) })).toBeUndefined();
      });
    });

    describe("with a range length", () => {
      inTimeZones((timeZone) => {
        const { parse: limited } = dateRangeFilter({ id: "r", minDays: 3, maxDays: 7 });

        it(`counts both ends, across daylight saving changes, in ${timeZone}`, () => {
          // 2024-03-31 and 2024-10-27 are daylight saving changes in Europe, 03-10 and 11-03 in the US.
          for (const [from, to] of [
            [day(2024, 3, 8), day(2024, 3, 14)],
            [day(2024, 3, 29), day(2024, 4, 4)],
            [day(2024, 10, 25), day(2024, 10, 31)],
            [day(2024, 11, 1), day(2024, 11, 7)],
          ] as const) {
            expect(limited({ from, to })).toEqual({ from, to });
          }
          expect(limited({ from: day(2024, 3, 8), to: day(2024, 3, 15) })).toBeUndefined();
          expect(limited({ from: day(2024, 3, 9), to: day(2024, 3, 11) })).toEqual({
            from: day(2024, 3, 9),
            to: day(2024, 3, 11),
          });
          expect(limited({ from: day(2024, 3, 9), to: day(2024, 3, 10) })).toBeUndefined();
        });
      });

      it("treats an open range as endless: long enough for minDays, too long for maxDays", () => {
        expect(dateRangeFilter({ id: "r", minDays: 3 }).parse({ from: day(2024, 1, 1) })).toEqual({
          from: day(2024, 1, 1),
        });
        expect(dateRangeFilter({ id: "r", maxDays: 7 }).parse({ from: day(2024, 1, 1) })).toBeUndefined();
        expect(dateRangeFilter({ id: "r", maxDays: 7 }).parse({ to: day(2024, 1, 1) })).toBeUndefined();
      });
    });
  });
});
