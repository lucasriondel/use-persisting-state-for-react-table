import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    projects: ["packages/*"],
    coverage: {
      provider: "v8",
      reporter: ["text", "json-summary", "html"],
      include: ["packages/*/src/**/*.{ts,tsx}"],
      thresholds: {
        // The filters core must stay fully covered (see #2).
        "packages/filters/src/**": {
          lines: 100,
          branches: 100,
        },
      },
    },
  },
});
