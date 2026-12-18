import { defineConfig } from "tsdown";

export default defineConfig({
  entry: ["src/index.ts"],
  format: ["esm"],
  platform: "neutral",
  dts: { tsconfig: "tsconfig.build.json" },
  clean: true,
  // Private workspace packages are bundled in; dependencies and
  // peerDependencies from package.json (effect, react, TanStack Table)
  // stay external.
  deps: {
    alwaysBundle: [/^@upsrt\//],
  },
});
