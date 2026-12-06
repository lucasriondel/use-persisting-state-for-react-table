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
          functions: 100,
          statements: 100,
        },
        // So must the persistence package every Filter is saved through (see #6).
        "packages/persistence/src/**": {
          lines: 100,
          branches: 100,
          functions: 100,
          statements: 100,
        },
      },
    },
  },
});
