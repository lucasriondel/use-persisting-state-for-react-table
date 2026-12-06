import { describe, expect, expectTypeOf, it } from "@effect/vitest";
import { type Codec, dateFilter, type Filter, type FilterValue } from "@upsrt/filters";
import { inTimeZones } from "./timeZones.ts";

describe("dateFilter", () => {
  it("is linked to the column with the same id by default", () => {
    const filter = dateFilter({ id: "birthdate" });
    expect(filter.id).toBe("birthdate");
    expect(filter.columnId).toBe("birthdate");
    expect(filter.kind).toBe("date");
  });

  it("can be linked to another column", () => {
    expect(dateFilter({ id: "born", column: "birthdate" }).columnId).toBe("birthdate");
  });

  it("infers its id and a Date value", () => {
    const filter = dateFilter({ id: "birthdate" });
    expectTypeOf(filter).toEqualTypeOf<Filter<"birthdate", Date>>();
    expectTypeOf<FilterValue<typeof filter>>().toEqualTypeOf<Date>();
  });

  describe("built-in codec", () => {
    const { codec } = dateFilter({ id: "birthdate" });

    inTimeZones((timeZone) => {
      it(`saves the calendar day picked, in ${timeZone}`, () => {
        expect(codec.encode(new Date(2006, 6, 3))).toBe("2006-07-03");
        expect(codec.encode(new Date(2006, 6, 3, 23, 59))).toBe("2006-07-03");
      });

      it(`restores the same calendar day at local midnight, in ${timeZone}`, () => {
        const date = codec.decode("2006-07-03");
        expect([date.getFullYear(), date.getMonth(), date.getDate(), date.getHours()]).toEqual([2006, 6, 3, 0]);
      });

      it(`round-trips days around daylight saving changes, in ${timeZone}`, () => {
        for (const day of ["2024-03-10", "2024-03-31", "2024-04-07", "2024-09-29", "2024-10-27", "2024-11-03"]) {
          expect(codec.encode(codec.decode(day))).toBe(day);
        }
      });
    });

    it("pads years before 1000 and keeps years before 100 as they are", () => {
      expect(codec.decode("0050-01-02").getFullYear()).toBe(50);
      expect(codec.encode(codec.decode("0050-01-02"))).toBe("0050-01-02");
    });

    it("rejects text that is not a calendar day", () => {
      for (const raw of ["", "2006-7-3", "2006-07-03T00:00:00Z", "03/07/2006", "2006-02-30", "2006-13-01", "abc"]) {
        expect(() => codec.decode(raw)).toThrow();
      }
    });
  });

  it("accepts a replacement codec", () => {
    const epoch: Codec<Date> = { encode: (v) => String(v.getTime()), decode: (raw) => new Date(Number(raw)) };
    expect(dateFilter({ id: "d", codec: epoch }).codec).toBe(epoch);
    // @ts-expect-error a date Filter's codec must handle dates
    dateFilter({ id: "d", codec: { encode: (v: string) => v, decode: (raw: string) => raw } });
  });

  describe("parse", () => {
    const { parse } = dateFilter({ id: "d" });

    it("keeps a valid date, at the start of its day", () => {
      expect(parse(new Date(2006, 6, 3))).toEqual(new Date(2006, 6, 3));
      expect(parse(new Date(2006, 6, 3, 15, 30))).toEqual(new Date(2006, 6, 3));
    });

    it("rejects empty, invalid and non-date values", () => {
      for (const value of [undefined, null, "", "2006-07-03", 0, new Date(Number.NaN), [new Date()]]) {
        expect(parse(value)).toBeUndefined();
      }
    });

    describe("with bounds", () => {
      const bounded = dateFilter({ id: "d", min: new Date(2020, 0, 10, 18), max: new Date(2020, 0, 20, 6) });

      it("keeps days within the bounds, bounds included", () => {
        expect(bounded.parse(new Date(2020, 0, 10))).toEqual(new Date(2020, 0, 10));
        expect(bounded.parse(new Date(2020, 0, 15))).toEqual(new Date(2020, 0, 15));
        expect(bounded.parse(new Date(2020, 0, 20, 23))).toEqual(new Date(2020, 0, 20));
      });

      it("drops days outside the bounds", () => {
        expect(bounded.parse(new Date(2020, 0, 9, 23, 59))).toBeUndefined();
        expect(bounded.parse(new Date(2020, 0, 21))).toBeUndefined();
      });

      it("accepts a single bound", () => {
        expect(dateFilter({ id: "d", min: new Date(2020, 0, 10) }).parse(new Date(2030, 0, 1))).toEqual(
          new Date(2030, 0, 1),
        );
        expect(dateFilter({ id: "d", max: new Date(2020, 0, 10) }).parse(new Date(2020, 0, 11))).toBeUndefined();
      });
    });
  });
});
