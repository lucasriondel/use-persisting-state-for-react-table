import { describe, expect, it, vi } from "@effect/vitest";
import { multiSelectFilter, selectFilter, textFilter } from "@upsrt/filters";
import { storageCodec } from "@upsrt/filters/internal";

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
});
