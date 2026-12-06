import { describe, expect, it } from "@effect/vitest";
import { textFilter } from "@upsrt/filters";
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
});
