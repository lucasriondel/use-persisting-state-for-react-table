import { describe, expect, expectTypeOf, it } from "@effect/vitest";
import { type Codec, type Filter, type FilterValue, selectFilter } from "@upsrt/filters";

describe("selectFilter", () => {
  it("is linked to the column with the same id by default, or to another column", () => {
    expect(selectFilter({ id: "status", options: ["active"] }).columnId).toBe("status");
    expect(selectFilter({ id: "state", column: "status", options: ["active"] }).columnId).toBe("status");
  });

  describe("with a static list of options", () => {
    const { parse } = selectFilter({ id: "status", options: ["active", "inactive"] });

    it("keeps a value that is one of the options", () => {
      expect(parse("active")).toBe("active");
    });

    it("rejects a value that is not one of the options", () => {
      expect(parse("archived")).toBeUndefined();
      expect(parse(undefined)).toBeUndefined();
      expect(parse(["active"])).toBeUndefined();
    });

    it("rejects a value equal to an option only once turned into a string", () => {
      expect(selectFilter({ id: "size", options: [1, 2] }).parse("1")).toBeUndefined();
    });
  });

  describe("with a sync function as Resolver", () => {
    it("checks values against the options the function returns at that time", () => {
      let options = ["active"];
      const { parse } = selectFilter({ id: "status", options: () => options });
      expect(parse("inactive")).toBeUndefined();
      options = ["active", "inactive"];
      expect(parse("inactive")).toBe("inactive");
    });
  });

  describe("with an async function as Resolver", () => {
    it("is ready at once when its Resolver is a list or a sync function", async () => {
      const listed = selectFilter({ id: "status", options: ["active"] });
      expect(listed.status()).toBe("ready");
      await expect(listed.settled()).resolves.toBeUndefined();
      const filter = selectFilter({ id: "status", options: () => ["active"] });
      expect(filter.status()).toBe("ready");
      await expect(filter.settled()).resolves.toBeUndefined();
    });

    it("is loading until the promise resolves, then checks values against the loaded options", async () => {
      let resolve: (options: ReadonlyArray<string>) => void = () => {};
      const promise = new Promise<ReadonlyArray<string>>((done) => (resolve = done));
      const filter = selectFilter({ id: "status", options: () => promise });
      expect(filter.status()).toBe("loading");
      expect(filter.parse("active")).toBeUndefined();
      resolve(["active", "inactive"]);
      await filter.settled();
      expect(filter.status()).toBe("ready");
      expect(filter.parse("active")).toBe("active");
      expect(filter.parse("archived")).toBeUndefined();
    });

    it("calls the async Resolver once", async () => {
      let calls = 0;
      const filter = selectFilter({ id: "size", options: async () => (calls++, [1, 2]) });
      filter.status();
      await filter.settled();
      expect(filter.parse(2)).toBe(2);
      expect(filter.codec.decode("2")).toBe(2);
      expect(calls).toBe(1);
    });

    it("is in error, with no options, when the promise rejects", async () => {
      const filter = selectFilter({ id: "status", options: () => Promise.reject(new Error("offline")) });
      expect(filter.status()).toBe("loading");
      await filter.settled();
      expect(filter.status()).toBe("error");
      expect(filter.parse("active")).toBeUndefined();
    });

    it("does not show saved values before its options load unless asked to", () => {
      expect(selectFilter({ id: "status", options: async () => ["active"] }).showSavedWhileLoading).toBe(false);
      expect(
        selectFilter({ id: "status", options: async () => ["active"], showSavedWhileLoading: true }).showSavedWhileLoading,
      ).toBe(true);
    });
  });

  describe("types", () => {
    it("infers the value type from a static list of options", () => {
      const filter = selectFilter({ id: "status", options: ["active", "inactive"] });
      expectTypeOf(filter).toEqualTypeOf<Filter<"status", "active" | "inactive">>();
      expectTypeOf<FilterValue<typeof filter>>().toEqualTypeOf<"active" | "inactive">();
      expectTypeOf(selectFilter({ id: "size", options: [1, 2] })).toEqualTypeOf<Filter<"size", 1 | 2>>();
    });

    it("infers the value type from what a sync Resolver returns", () => {
      const statuses = ["active", "inactive"] as const;
      expectTypeOf(selectFilter({ id: "status", options: () => statuses })).toEqualTypeOf<
        Filter<"status", "active" | "inactive">
      >();
      const loaded: string[] = [];
      expectTypeOf(selectFilter({ id: "status", options: () => loaded })).toEqualTypeOf<Filter<"status", string>>();
    });

    it("infers the value type from what an async Resolver resolves to", () => {
      const statuses = ["active", "inactive"] as const;
      expectTypeOf(selectFilter({ id: "status", options: async () => statuses })).toEqualTypeOf<
        Filter<"status", "active" | "inactive">
      >();
      expectTypeOf(selectFilter({ id: "size", options: () => Promise.resolve([1, 2]) })).toEqualTypeOf<
        Filter<"size", number>
      >();
    });

    it("only accepts string or number options", () => {
      // @ts-expect-error options are strings or numbers
      selectFilter({ id: "status", options: [{ value: "active" }] });
    });
  });

  describe("built-in codec", () => {
    it("saves an option as its string form", () => {
      expect(selectFilter({ id: "status", options: ["active"] }).codec.encode("active")).toBe("active");
      expect(selectFilter({ id: "size", options: [1, 2] }).codec.encode(2)).toBe("2");
    });

    it("restores an option with its own type", () => {
      expect(selectFilter({ id: "size", options: [1, 2] }).codec.decode("2")).toBe(2);
      expect(selectFilter({ id: "code", options: ["007", 7] }).codec.decode("007")).toBe("007");
      expect(selectFilter({ id: "flag", options: ["true"] }).codec.decode("true")).toBe("true");
    });

    it("restores a saved string that matches no option as is, for parse to reject", () => {
      const filter = selectFilter({ id: "status", options: ["active"] });
      expect(filter.parse(filter.codec.decode("archived"))).toBeUndefined();
    });
  });

  it("accepts a replacement codec", () => {
    const short: Codec<"active" | "inactive"> = {
      encode: (v) => v.slice(0, 1),
      decode: (raw) => (raw === "a" ? "active" : "inactive"),
    };
    expect(selectFilter({ id: "status", options: ["active", "inactive"], codec: short }).codec).toBe(short);
  });
});
