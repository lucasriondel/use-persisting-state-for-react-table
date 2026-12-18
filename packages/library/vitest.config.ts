import { defineProject } from "vitest/config";

export default defineProject({
  test: {
    name: "library",
    environment: "node",
    include: ["test/**/*.test.{ts,tsx}"],
  },
});
