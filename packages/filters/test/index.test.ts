import { describe, expect, it } from "@effect/vitest";
import { Effect } from "effect";

describe("@upsrt/filters", () => {
  it("exposes a package entry point", async () => {
    await expect(import("@upsrt/filters")).resolves.toBeDefined();
  });

  it.effect("runs Effect programs under @effect/vitest", () =>
    Effect.gen(function* () {
      const value = yield* Effect.succeed(1);
      expect(value).toBe(1);
    }),
  );
});
