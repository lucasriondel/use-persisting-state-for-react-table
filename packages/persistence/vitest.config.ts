import { defineProject } from "vitest/config";

export default defineProject({
  test: {
    name: "persistence",
    environment: "jsdom",
    include: ["test/**/*.test.{ts,tsx}"],
  },
});
