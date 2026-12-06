import { describe, expect, it } from "@effect/vitest";

describe("@upsrt/persistence", () => {
  it("exposes a package entry point", async () => {
    await expect(import("@upsrt/persistence")).resolves.toBeDefined();
  });
});
