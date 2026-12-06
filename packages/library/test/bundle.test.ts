import { execFile } from "node:child_process";
import { readFile } from "node:fs/promises";
import { promisify } from "node:util";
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

  it("keeps Effect out of the type declarations, which import nothing but TanStack Table and React", async () => {
    const imports = [...(await read("index.d.ts")).matchAll(/^import\b.*?(?:from\s+)?"([^"]+)";?$/gm)].map(
      ([, source]) => source,
    );
    expect(imports.filter((source) => source !== "@tanstack/react-table" && source !== "react")).toEqual([]);
    expect(await read("index.d.ts")).not.toMatch(/["']effect["']/);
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
      "@tanstack/react-table": "^9",
      react: ">=18",
    });
  });

  it("packs only the bundle, the manifest, the README and the license", async () => {
    const { stdout } = await promisify(execFile)("npm", ["pack", "--dry-run", "--json"], { cwd: packageDir });
    const [packed] = JSON.parse(stdout) as Array<{ files: Array<{ path: string }> }>;
    const files = packed?.files.map((file) => file.path) ?? [];
    expect(files).toEqual(expect.arrayContaining(["LICENSE", "README.md", "package.json"]));
    expect(files.filter((file) => !["LICENSE", "README.md", "package.json"].includes(file))).toEqual(
      files.filter((file) => file.startsWith("dist/")),
    );
    expect(await readFile(`${packageDir}/README.md`, "utf8")).toBe(
      await readFile(`${packageDir}/../../README.md`, "utf8"),
    );
  }, 60_000);
});
