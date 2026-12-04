/**
 * Copyright (C) 2024-2026 jango_blockchained
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
import { describe, expect, test } from "bun:test";
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

const root = join(import.meta.dir, "..");
const nodeBundle = join(root, "dist/index.js");
const browserBundle = join(root, "dist/browser.js");
const parseBundle = join(root, "dist/parse.js");
const dts = join(root, "dist/types/index.d.ts");
const runtimeDts = join(root, "dist/types/runtime/interpret.d.ts");

function ensureBuild(): void {
  if (
    existsSync(nodeBundle) &&
    existsSync(browserBundle) &&
    existsSync(parseBundle) &&
    existsSync(dts)
  )
    return;
  const r = spawnSync("bun", ["run", "scripts/build.ts"], {
    cwd: root,
    encoding: "utf8",
  });
  expect(r.status).toBe(0);
}

// Per-test timeouts: the default 5s is too tight for the subprocess-spawning
// tests here. Under full-suite parallel load (122 files), the node spawn of
// the 1.35 MB ESM bundle measured ~2–18s wall (vs ~0.3s warm-idle); a fresh
// clone can also trigger a cold `bun run scripts/build.ts` via ensureBuild().
// 15s leaves headroom without masking a hung process. See board card
// "deflake-test-bundle-test-ts-5s-t-1152c95c".
const SPAWN_TIMEOUT_MS = 15_000;

describe("node / browser bundle", () => {
  test(
    "bun build emits node + browser + generated d.ts",
    () => {
      ensureBuild();
      expect(existsSync(nodeBundle)).toBe(true);
      expect(existsSync(browserBundle)).toBe(true);
      expect(existsSync(parseBundle)).toBe(true);
      expect(existsSync(dts)).toBe(true);
      expect(existsSync(runtimeDts)).toBe(true);
      const runtime = readFileSync(runtimeDts, "utf8");
      expect(runtime).toContain("updateLastBar");
      expect(runtime).toContain("appendBars");
      expect(runtime).toContain("close(): RuntimeResult");
    },
    SPAWN_TIMEOUT_MS,
  );

  test(
    "parse subpath bundle parses without the full runtime",
    () => {
      ensureBuild();
      const r = spawnSync(
        "node",
        [
          "--input-type=module",
          "-e",
          `import { parse } from ${JSON.stringify(parseBundle)};
         const tree = parse("//@version=5\\nindicator(\\"t\\")\\nplot(close)");
         if (tree.kind !== "Script") process.exit(2);
         process.exit(0);`,
        ],
        { encoding: "utf8" },
      );
      expect(r.stderr || "").not.toContain("Error");
      expect(r.status).toBe(0);
    },
    SPAWN_TIMEOUT_MS,
  );

  test(
    "node can parse and Runtime.run the ESM bundle",
    () => {
      ensureBuild();
      const r = spawnSync(
        "node",
        [
          "--input-type=module",
          "-e",
          `import { parse, Runtime } from ${JSON.stringify(nodeBundle)};
         const src = "//@version=5\\nindicator(\\"t\\")\\nplot(ta.sma(close,2))";
         if (parse(src).kind !== "Script") process.exit(2);
         const out = new Runtime("T").run(src, [{close:1},{close:2},{close:3}]);
         if (out.error) { console.error(out.error); process.exit(3); }
         if (out.plots[2] !== 2.5) { console.error(out.plots); process.exit(4); }
         process.exit(0);`,
        ],
        { encoding: "utf8" },
      );
      expect(r.stderr || "").not.toContain("Error");
      expect(r.status).toBe(0);
    },
    SPAWN_TIMEOUT_MS,
  );
});
