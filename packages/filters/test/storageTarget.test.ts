import { describe, expect, expectTypeOf, it } from "@effect/vitest";
import { type StorageTarget, textFilter } from "@upsrt/filters";

describe("a Filter's storage target", () => {
  it("follows the filter list's default when none is given", () => {
    expect(textFilter({ id: "q" }).storage).toBeUndefined();
  });

  it("can be set to local storage or to the URL", () => {
    expect(textFilter({ id: "q", storage: "localStorage" }).storage).toBe("localStorage");
    expect(textFilter({ id: "q", storage: "url" }).storage).toBe("url");
  });

  it("is either the URL or local storage", () => {
    expectTypeOf<StorageTarget>().toEqualTypeOf<"url" | "localStorage">();
    // @ts-expect-error only "url" and "localStorage" are storage targets
    textFilter({ id: "q", storage: "session" });
  });
});
