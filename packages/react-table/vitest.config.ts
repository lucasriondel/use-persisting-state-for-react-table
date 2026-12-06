import { defineProject } from "vitest/config";

export default defineProject({
  test: {
    name: "react-table",
    environment: "jsdom",
    include: ["test/**/*.test.{ts,tsx}"],
  },
});
