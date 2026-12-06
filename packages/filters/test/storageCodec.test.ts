import { describe, expect, it, vi } from "@effect/vitest";
import { multiSelectFilter, selectFilter, textFilter } from "@upsrt/filters";
import { savedValue, storageCodec } from "@upsrt/filters/internal";

describe("storageCodec", () => {
  it("saves a value through the Filter's codec", () => {
    expect(storageCodec(textFilter({ id: "q" })).encode("ada")).toBe("ada");
  });

  it("restores a saved value through the Filter's codec and parse step", () => {
    expect(storageCodec(textFilter({ id: "q" })).decode("ada")).toBe("ada");
  });

  it("throws on a saved value that is empty or invalid, so storage ignores it", () => {
    expect(() => storageCodec(textFilter({ id: "q" })).decode("")).toThrow('Filter "q"');
  });

  describe("onStale", () => {
    it("is not called when the saved value is restored as saved", () => {
      const onStale = vi.fn();
      storageCodec(selectFilter({ id: "status", options: ["active"] }), onStale).decode("active");
      expect(onStale).not.toHaveBeenCalled();
    });

    it("is called when the saved value is dropped", () => {
      const onStale = vi.fn();
      const codec = storageCodec(selectFilter({ id: "status", options: ["active"] }), onStale);
      expect(() => codec.decode("archived")).toThrow('Filter "status"');
      expect(onStale).toHaveBeenCalledOnce();
    });

    it("is called when the Filter's codec cannot read the saved value", () => {
      const onStale = vi.fn();
      const codec = storageCodec(multiSelectFilter({ id: "teams", options: ["dev"] }), onStale);
      expect(() => codec.decode("not json")).toThrow('Filter "teams"');
      expect(onStale).toHaveBeenCalledOnce();
    });

    it("is called when the restored value differs from the saved one", () => {
      const onStale = vi.fn();
      const codec = storageCodec(multiSelectFilter({ id: "teams", options: ["dev"] }), onStale);
      expect(codec.decode('["dev","marketing"]')).toEqual(["dev"]);
      expect(onStale).toHaveBeenCalledOnce();
    });
  });

  describe("with an async Resolver", () => {
    const deferred = () => {
      let resolve: (options: ReadonlyArray<string>) => void = () => {};
      let reject: (error: unknown) => void = () => {};
      const promise = new Promise<ReadonlyArray<string>>((done, fail) => ((resolve = done), (reject = fail)));
      return { promise, resolve, reject };
    };

    it("keeps a saved value pending, without dropping it, until the options load", async () => {
      const options = deferred();
      const onStale = vi.fn();
      const filter = selectFilter({ id: "status", options: () => options.promise });
      const saved = storageCodec(filter, onStale).decode("archived");
      expect(savedValue(filter, saved, onStale)).toBeUndefined();
      expect(onStale).not.toHaveBeenCalled();

      options.resolve(["active"]);
      await filter.settled();
      expect(savedValue(filter, saved, onStale)).toBeUndefined();
      expect(onStale).toHaveBeenCalledOnce();
      expect(savedValue(filter, storageCodec(filter).decode("active"))).toBe("active");
    });

    it("restores a pending value once the options load", async () => {
      const options = deferred();
      const filter = selectFilter({ id: "status", options: () => options.promise });
      const saved = storageCodec(filter).decode("active");
      options.resolve(["active"]);
      await filter.settled();
      expect(savedValue(filter, saved)).toBe("active");
    });

    it("shows a pending value unchecked when asked to", () => {
      const filter = multiSelectFilter({ id: "teams", options: () => deferred().promise, showSavedWhileLoading: true });
      const codec = storageCodec(filter);
      expect(savedValue(filter, codec.decode('["dev","hr"]'))).toEqual(["dev", "hr"]);
      expect(savedValue(filter, codec.decode("not json"))).toBeUndefined();
    });

    it("keeps a saved value pending, without dropping it, when the Resolver rejects", async () => {
      const options = deferred();
      const onStale = vi.fn();
      const filter = selectFilter({ id: "status", options: () => options.promise });
      const saved = storageCodec(filter, onStale).decode("active");
      options.reject(new Error("offline"));
      await filter.settled();
      expect(filter.status()).toBe("error");
      expect(savedValue(filter, saved, onStale)).toBeUndefined();
      expect(onStale).not.toHaveBeenCalled();
    });
  });

  it("savedValue returns a value restored from storage as is", () => {
    expect(savedValue(textFilter({ id: "q" }), "ada")).toBe("ada");
    expect(savedValue(textFilter({ id: "q" }), undefined)).toBeUndefined();
  });
});
