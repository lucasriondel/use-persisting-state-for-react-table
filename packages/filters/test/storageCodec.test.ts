import { describe, expect, it } from "@effect/vitest";
import { multiSelectFilter, selectFilter, textFilter } from "@upsrt/filters";
import { restore, SavedString, storageCodec } from "@upsrt/filters/internal";

const saved = (raw: string) => storageCodec(textFilter({ id: "any" })).decode(raw);

describe("storageCodec", () => {
  it("saves a value through the Filter's codec", () => {
    const lowerCase = { encode: (value: string) => value.toLowerCase(), decode: (raw: string) => raw };
    expect(storageCodec(textFilter({ id: "q", codec: lowerCase })).encode("ADA")).toBe("ada");
  });

  it("hands a saved string over as is, without reading or rejecting it", () => {
    expect(storageCodec(textFilter({ id: "q" })).decode("")).toEqual(new SavedString(""));
  });

  it("saves a saved string back as it was saved", () => {
    expect(storageCodec(textFilter({ id: "q" })).encode(new SavedString("ADA"))).toBe("ADA");
  });
});

describe("restore", () => {
  it("is no value when nothing is saved", () => {
    expect(restore(textFilter({ id: "q" }), undefined)).toEqual({ value: undefined, stale: false });
  });

  it("restores a saved string through the Filter's codec and parse step", () => {
    expect(restore(textFilter({ id: "q" }), saved("ada"))).toEqual({ value: "ada", stale: false });
  });

  it("drops a saved value the Filter rejects, as stale", () => {
    expect(restore(textFilter({ id: "q" }), saved(""))).toEqual({ value: undefined, stale: true });
    expect(restore(selectFilter({ id: "status", options: ["active"] }), saved("archived"))).toEqual({
      value: undefined,
      stale: true,
    });
  });

  it("drops a saved value the Filter's codec cannot read, as stale", () => {
    expect(restore(multiSelectFilter({ id: "teams", options: ["dev"] }), saved("not json"))).toEqual({
      value: undefined,
      stale: true,
    });
  });

  it("is stale when the restored value differs from the saved one", () => {
    expect(restore(multiSelectFilter({ id: "teams", options: ["dev"] }), saved('["dev","marketing"]'))).toEqual({
      value: ["dev"],
      stale: true,
    });
  });

  describe("with an async Resolver", () => {
    const deferred = () => {
      let resolve: (options: ReadonlyArray<string>) => void = () => {};
      let reject: (error: unknown) => void = () => {};
      const promise = new Promise<ReadonlyArray<string>>((done, fail) => ((resolve = done), (reject = fail)));
      return { promise, resolve, reject };
    };

    it("keeps a saved value unchecked, and not stale, until the options load", async () => {
      const options = deferred();
      const filter = selectFilter({ id: "status", options: () => options.promise });
      expect(restore(filter, saved("archived"))).toEqual({ value: undefined, stale: false });

      options.resolve(["active"]);
      await filter.settled();
      expect(restore(filter, saved("archived"))).toEqual({ value: undefined, stale: true });
      expect(restore(filter, saved("active"))).toEqual({ value: "active", stale: false });
    });

    it("shows a saved value unchecked while loading when asked to", () => {
      const filter = multiSelectFilter({ id: "teams", options: () => deferred().promise, showSavedWhileLoading: true });
      expect(restore(filter, saved('["dev","hr"]'))).toEqual({ value: ["dev", "hr"], stale: false });
      expect(restore(filter, saved("not json"))).toEqual({ value: undefined, stale: false });
    });

    it("keeps a saved value unchecked, and not stale, when the Resolver rejects", async () => {
      const options = deferred();
      const filter = selectFilter({ id: "status", options: () => options.promise });
      options.reject(new Error("offline"));
      await filter.settled();
      expect(filter.status()).toBe("error");
      expect(restore(filter, saved("active"))).toEqual({ value: undefined, stale: false });
    });
  });
});
