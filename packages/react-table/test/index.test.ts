import { describe, expect, it } from "@effect/vitest";

describe("@upsrt/react-table", () => {
  it("exposes a package entry point", async () => {
    await expect(import("@upsrt/react-table")).resolves.toBeDefined();
  });
});
