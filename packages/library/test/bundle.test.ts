import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { beforeAll, describe, expect, it } from "@effect/vitest";
import { build } from "tsdown";

const packageDir = fileURLToPath(new URL("..", import.meta.url));
const outDir = fileURLToPath(new URL("../dist-test", import.meta.url));

const read = (file: string) => readFile(`${outDir}/${file}`, "utf8");

describe("published package", () => {
  beforeAll(async () => {
    await build({ cwd: packageDir, outDir, logLevel: "silent" });
  }, 60_000);

  it("bundles the private workspace packages into the JavaScript entry", async () => {
    expect(await read("index.js")).not.toContain("@upsrt/");
  });

  it("bundles the private workspace packages into the type declarations", async () => {
    expect(await read("index.d.ts")).not.toContain("@upsrt/");
  });

  it("can be imported from its root entry", async () => {
    await expect(import(`${outDir}/index.js`)).resolves.toBeDefined();
  });

  it("is publishable, with effect as a dependency and react, TanStack Table as peers", async () => {
    const manifest = JSON.parse(await readFile(`${packageDir}/package.json`, "utf8"));
    expect(manifest.name).toBe("use-persisting-state-for-react-table");
    expect(manifest.private).toBeUndefined();
    expect(Object.keys(manifest.dependencies)).toEqual(["effect"]);
    expect(manifest.dependencies.effect).toMatch(/^\^4\./);
    expect(manifest.peerDependencies).toEqual({
      "@tanstack/react-table": expect.stringMatching(/^\^9\./),
      react: ">=18",
    });
  });
});
