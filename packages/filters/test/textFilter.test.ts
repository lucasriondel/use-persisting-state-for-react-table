import { describe, expect, expectTypeOf, it } from "@effect/vitest";
import { type Codec, type Filter, textFilter } from "@upsrt/filters";

describe("textFilter", () => {
  it("is linked to the column with the same id by default", () => {
    const filter = textFilter({ id: "firstName" });
    expect(filter.id).toBe("firstName");
    expect(filter.columnId).toBe("firstName");
  });

  it("can be linked to another column", () => {
    expect(textFilter({ id: "name", column: "firstName" }).columnId).toBe("firstName");
  });

  it("infers its id and a string value", () => {
    expectTypeOf(textFilter({ id: "firstName" })).toEqualTypeOf<Filter<"firstName", string>>();
  });

  describe("built-in codec", () => {
    const { codec } = textFilter({ id: "q" });

    it("saves the text as typed", () => {
      expect(codec.encode("ada lovelace")).toBe("ada lovelace");
    });

    it("restores digits and keywords as text, never as numbers or booleans", () => {
      expect(codec.decode("123")).toBe("123");
      expect(codec.decode("true")).toBe("true");
      expect(codec.decode('"quoted"')).toBe('"quoted"');
    });
  });

  it("accepts a replacement codec", () => {
    const upper: Codec<string> = { encode: (v) => v.toUpperCase(), decode: (raw) => raw.toLowerCase() };
    expect(textFilter({ id: "q", codec: upper }).codec).toBe(upper);
  });

  describe("parse", () => {
    const { parse } = textFilter({ id: "q" });

    it("keeps a non-empty string", () => {
      expect(parse("ada")).toBe("ada");
    });

    it("treats an empty string as no value", () => {
      expect(parse("")).toBeUndefined();
    });

    it("rejects values that are not strings", () => {
      expect(parse(123)).toBeUndefined();
      expect(parse(undefined)).toBeUndefined();
      expect(parse(["a"])).toBeUndefined();
    });
  });
});
