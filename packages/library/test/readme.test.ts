import { execFile } from "node:child_process";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { describe, expect, it } from "@effect/vitest";

const packageDir = fileURLToPath(new URL("..", import.meta.url));
const readme = fileURLToPath(new URL("../../../README.md", import.meta.url));
// Inside the package, so snippets resolve react and TanStack Table like the package does.
const checkDir = fileURLToPath(new URL("../.readme-check", import.meta.url));
const tsc = fileURLToPath(new URL("../../../node_modules/.bin/tsc", import.meta.url));

/** The TypeScript code blocks of the README, each a self-contained module. */
const snippets = async (): Promise<ReadonlyArray<string>> => {
  const text = await readFile(readme, "utf8");
  return [...text.matchAll(/^```tsx?\n([\s\S]*?)^```$/gm)].map((match) => match[1] ?? "");
};

describe("README", () => {
  it("has TypeScript examples for every factory and the hook", async () => {
    const code = (await snippets()).join("\n");
    for (const name of [
      "useTableState",
      "selectFilter",
      "multiSelectFilter",
      "textFilter",
      "numericFilter",
      "numericRangeFilter",
      "dateFilter",
      "dateRangeFilter",
      "booleanFilter",
      "customFilter",
      "filterFn",
      "filterStatus",
      "showSavedWhileLoading",
    ]) {
      expect(code, name).toContain(name);
    }
  });

  it("imports only from the published package's root entry", async () => {
    for (const snippet of await snippets()) {
      for (const [, from] of snippet.matchAll(/from "([^"]+)"/g)) {
        expect(["use-persisting-state-for-react-table", "@tanstack/react-table", "react"]).toContain(from);
      }
    }
  });

  it("has TypeScript examples that typecheck against the published API", async () => {
    await rm(checkDir, { recursive: true, force: true });
    await mkdir(checkDir, { recursive: true });
    const blocks = await snippets();
    await Promise.all(blocks.map((code, index) => writeFile(`${checkDir}/snippet-${index}.tsx`, code)));
    await writeFile(
      `${checkDir}/tsconfig.json`,
      JSON.stringify({
        extends: "../../../tsconfig.base.json",
        compilerOptions: {
          paths: { "use-persisting-state-for-react-table": ["../src/index.ts"] },
          noUnusedLocals: false,
        },
        include: ["*.tsx"],
      }),
    );
    const result = await promisify(execFile)(tsc, ["--noEmit", "-p", `${checkDir}/tsconfig.json`], {
      cwd: packageDir,
    }).then(
      () => "",
      (error: { stdout?: string }) => error.stdout ?? String(error),
    );
    expect(result).toBe("");
    await rm(checkDir, { recursive: true, force: true });
  }, 60_000);
});
