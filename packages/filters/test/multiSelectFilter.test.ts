import { describe, expect, expectTypeOf, it } from "@effect/vitest";
import { type Codec, type Filter, type FilterValue, multiSelectFilter } from "@upsrt/filters";

const teams = ["finance", "sales", "hr", "dev"] as const;

describe("multiSelectFilter", () => {
  it("is linked to the column with the same id by default, or to another column", () => {
    expect(multiSelectFilter({ id: "teams", options: teams }).columnId).toBe("teams");
    expect(multiSelectFilter({ id: "t", column: "teams", options: teams }).columnId).toBe("teams");
  });

  describe("parse", () => {
    const { parse } = multiSelectFilter({ id: "teams", options: teams });

    it("keeps a list of options", () => {
      expect(parse(["finance", "dev"])).toEqual(["finance", "dev"]);
    });

    it("drops the values that are not options and duplicates, keeping the order", () => {
      expect(parse(["dev", "marketing", "finance", "dev"])).toEqual(["dev", "finance"]);
    });

    it("treats an empty list, or a list without any option, as no value", () => {
      expect(parse([])).toBeUndefined();
      expect(parse(["marketing"])).toBeUndefined();
    });

    it("rejects values that are not lists", () => {
      expect(parse("finance")).toBeUndefined();
      expect(parse(undefined)).toBeUndefined();
    });

    it("checks values against what a sync Resolver returns at that time", () => {
      let options = ["finance"];
      const filter = multiSelectFilter({ id: "teams", options: () => options });
      expect(filter.parse(["finance", "sales"])).toEqual(["finance"]);
      options = ["finance", "sales"];
      expect(filter.parse(["finance", "sales"])).toEqual(["finance", "sales"]);
    });
  });

  describe("with an async function as Resolver", () => {
    it("keeps no value until its options load, then keeps the loaded options only", async () => {
      const filter = multiSelectFilter({ id: "teams", options: async () => ["dev", "hr"], showSavedWhileLoading: true });
      expect(filter.status()).toBe("loading");
      expect(filter.showSavedWhileLoading).toBe(true);
      expect(filter.parse(["dev"])).toBeUndefined();
      await filter.settled();
      expect(filter.status()).toBe("ready");
      expect(filter.parse(["dev", "sales"])).toEqual(["dev"]);
    });

    it("infers the value type from what the Resolver resolves to", () => {
      const teams = ["dev", "hr"] as const;
      expectTypeOf(multiSelectFilter({ id: "teams", options: async () => teams })).toEqualTypeOf<
        Filter<"teams", ReadonlyArray<"dev" | "hr">>
      >();
    });
  });

  describe("types", () => {
    it("infers a list of the options as its value", () => {
      const filter = multiSelectFilter({ id: "teams", options: ["finance", "sales"] });
      expectTypeOf(filter).toEqualTypeOf<Filter<"teams", ReadonlyArray<"finance" | "sales">>>();
      expectTypeOf<FilterValue<typeof filter>>().toEqualTypeOf<ReadonlyArray<"finance" | "sales">>();
      expectTypeOf(multiSelectFilter({ id: "sizes", options: () => [1, 2] as const })).toEqualTypeOf<
        Filter<"sizes", ReadonlyArray<1 | 2>>
      >();
    });
  });

  describe("built-in codec", () => {
    const { codec } = multiSelectFilter({ id: "teams", options: teams });

    it("saves the list as a JSON list of strings", () => {
      expect(codec.encode(["finance", "dev"])).toBe('["finance","dev"]');
      expect(multiSelectFilter({ id: "sizes", options: [1, 2] }).codec.encode([1, 2])).toBe('["1","2"]');
    });

    it("restores each option with its own type", () => {
      expect(codec.decode('["finance","dev"]')).toEqual(["finance", "dev"]);
      expect(multiSelectFilter({ id: "sizes", options: [1, "2"] }).codec.decode('["1","2"]')).toEqual([1, "2"]);
    });

    it("restores items that are not strings as is, for parse to drop", () => {
      const filter = multiSelectFilter({ id: "sizes", options: [1, 2] });
      expect(filter.codec.decode('["1",2]')).toEqual([1, 2]);
      expect(filter.parse(filter.codec.decode('[3,"1"]'))).toEqual([1]);
    });

    it("throws on a saved value that is not a JSON list, so storage ignores it", () => {
      expect(() => codec.decode("finance")).toThrow();
      expect(() => codec.decode('"finance"')).toThrow();
    });
  });

  it("accepts a replacement codec", () => {
    const csv: Codec<ReadonlyArray<"a" | "b">> = {
      encode: (v) => v.join(","),
      decode: (raw) => raw.split(",") as Array<"a" | "b">,
    };
    expect(multiSelectFilter({ id: "x", options: ["a", "b"], codec: csv }).codec).toBe(csv);
  });
});
