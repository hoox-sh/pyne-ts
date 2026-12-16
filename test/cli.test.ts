/**
 * Copyright (C) 2024-2026 jango_blockchained
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
import { describe, expect, test } from "bun:test";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  clampBars,
  MAX_BARS,
  MAX_INDENT,
  parseArgs,
  resolveUserFile,
  UsageError,
} from "../src/cli.ts";
import { visibleWidth } from "../src/cli/rich.ts";
import pkg from "../package.json";

const PYNE_TS = join(import.meta.dir, "..");

const GOOD = `//@version=5
indicator("cli")
plot(close)
`;

function writePine(source: string): string {
  const dir = mkdtempSync(join(tmpdir(), "pyne-ts-cli-"));
  const file = join(dir, "script.pine");
  writeFileSync(file, source, "utf8");
  return file;
}

function runCli(
  args: string[],
  env?: Record<string, string | undefined>,
): { code: number; stdout: string; stderr: string } {
  const proc = Bun.spawnSync(["bun", "src/cli.ts", ...args], {
    cwd: PYNE_TS,
    stdout: "pipe",
    stderr: "pipe",
    env: { ...process.env, ...env },
  });
  return {
    code: proc.exitCode ?? 1,
    stdout: new TextDecoder().decode(proc.stdout),
    stderr: new TextDecoder().decode(proc.stderr),
  };
}

function cli(...args: string[]): {
  code: number;
  stdout: string;
  stderr: string;
} {
  return runCli(["--plain", ...args]);
}

function hasStack(text: string): boolean {
  return /\n\s+at\s+\S+/.test(text);
}

function stripAnsi(text: string): string {
  return text.replace(/\x1b\[[0-9;?]*[ -/]*[@-~]/g, "");
}

// Per-test timeouts: the default 5s is too tight for the bun-CLI subprocess-
// spawning tests here. Under full-suite load, test/cli.test.ts:205 ("JSON
// --plain output is valid JSON without ANSI") measured ~5346ms and flaked
// against the 5s default — same load-dependent bun subprocess class as
// bundle.test.ts, not a race or assertion bug. 15s leaves headroom without
// masking a hung process. See board card
// "deflake-test-cli-test-ts-205-jso-34df4897".
const SPAWN_TIMEOUT_MS = 15_000;

describe("pyne-ts CLI", () => {
  test(
    "check good script",
    () => {
      const file = writePine(GOOD);
      const r = cli("check", file);
      expect(r.code).toBe(0);
      expect(r.stdout.trim()).toBe("ok");
      expect(r.stderr).toBe("");
    },
    SPAWN_TIMEOUT_MS,
  );

  test(
    "check plot( fails exit 1",
    () => {
      const file = writePine("plot(");
      const r = cli("check", file);
      expect(r.code).toBe(1);
      expect(r.stderr.length).toBeGreaterThan(0);
      expect(hasStack(r.stderr)).toBe(false);
    },
    SPAWN_TIMEOUT_MS,
  );

  test(
    "format emits indicator/plot",
    () => {
      const file = writePine(GOOD);
      const r = cli("format", file);
      expect(r.code).toBe(0);
      expect(r.stdout).toContain("indicator");
      expect(r.stdout).toContain("plot");
    },
    SPAWN_TIMEOUT_MS,
  );

  test(
    "run --bars 5 has plots length 5",
    () => {
      const file = writePine(GOOD);
      const r = cli("run", file, "--bars", "5");
      expect(r.code).toBe(0);
      const payload = JSON.parse(r.stdout) as { plots: unknown[] };
      expect(payload.plots).toHaveLength(5);
    },
    SPAWN_TIMEOUT_MS,
  );

  test(
    "help lists commands",
    () => {
      const r = cli("--help");
      expect(r.code).toBe(0);
      expect(r.stdout).toContain("check");
      expect(r.stdout).toContain("format");
      expect(r.stdout).toContain("run");
      expect(r.stdout).toContain("pyne-ts");
    },
    SPAWN_TIMEOUT_MS,
  );

  test(
    "info is JSON on a pipe",
    () => {
      const r = cli("info");
      expect(r.code).toBe(0);
      const payload = JSON.parse(r.stdout) as { name: string; version: string };
      expect(payload.name).toBe("pyne-ts");
      expect(payload.version).toBe(pkg.version);
    },
    SPAWN_TIMEOUT_MS,
  );

  test(
    "dump contains Script / Call",
    () => {
      const file = writePine(GOOD);
      const r = cli("dump", file);
      expect(r.code).toBe(0);
      expect(r.stdout).toContain("Script");
      expect(r.stdout).toContain("Call");
    },
    SPAWN_TIMEOUT_MS,
  );

  test(
    "forced rich check is not the bare ok line",
    () => {
      const file = writePine(GOOD);
      const r = runCli(["check", file, "--rich"], {
        FORCE_COLOR: "1",
        NO_COLOR: "",
      });
      expect(r.code).toBe(0);
      expect(r.stdout).toContain("check");
      expect(r.stdout).not.toBe("ok\n");
    },
    SPAWN_TIMEOUT_MS,
  );
});

describe("pyne-ts CLI hardening", () => {
  test(
    "--plain wins over leftover FORCE_COLOR",
    () => {
      const r = runCli(["info", "--plain"], { FORCE_COLOR: "1", NO_COLOR: "" });
      expect(r.code).toBe(0);
      expect(r.stdout).not.toContain("\x1b");
      const payload = JSON.parse(r.stdout) as { name: string; rich: boolean };
      expect(payload.name).toBe("pyne-ts");
      expect(payload.rich).toBe(false);
    },
    SPAWN_TIMEOUT_MS,
  );

  test(
    "--rich after the command is not eaten",
    () => {
      const file = writePine(GOOD);
      const r = runCli(["dump", file, "--rich"], {
        FORCE_COLOR: "",
        NO_COLOR: "",
      });
      expect(r.code).toBe(0);
      expect(r.stdout).toContain("dump");
      expect(r.stdout).not.toMatch(/^Script\(/);
    },
    SPAWN_TIMEOUT_MS,
  );

  test(
    "missing file is exit 2, stderr, no stack",
    () => {
      const r = cli("check", join(PYNE_TS, "no-such-pyne-ts-cli-file.pine"));
      expect(r.code).toBe(2);
      expect(r.stderr).toContain("file not found");
      expect(hasStack(r.stderr)).toBe(false);
      expect(r.stdout).toBe("");
    },
    SPAWN_TIMEOUT_MS,
  );

  test(
    "missing file argument is usage exit 2",
    () => {
      const r = cli("check");
      expect(r.code).toBe(2);
      expect(r.stderr).toContain("missing file");
    },
    SPAWN_TIMEOUT_MS,
  );

  test(
    "unknown command is usage exit 2",
    () => {
      const r = cli("nope");
      expect(r.code).toBe(2);
      expect(r.stderr).toContain("unknown command");
    },
    SPAWN_TIMEOUT_MS,
  );

  test(
    "unknown flag is usage exit 2",
    () => {
      const file = writePine(GOOD);
      const r = cli("check", file, "--nope");
      expect(r.code).toBe(2);
      expect(r.stderr).toContain("unknown argument");
    },
    SPAWN_TIMEOUT_MS,
  );

  test(
    "--bars NaN is usage exit 2",
    () => {
      const file = writePine(GOOD);
      const r = cli("run", file, "--bars", "NaN");
      expect(r.code).toBe(2);
      expect(r.stderr).toContain("--bars");
    },
    SPAWN_TIMEOUT_MS,
  );

  test(
    "--bars 1.5 is usage exit 2",
    () => {
      const file = writePine(GOOD);
      const r = cli("run", file, "--bars", "1.5");
      expect(r.code).toBe(2);
    },
    SPAWN_TIMEOUT_MS,
  );

  test(
    "broker flags reject non-finite values",
    () => {
      const file = writePine(GOOD);
      const r = cli("run", file, "--commission", "Infinity");
      expect(r.code).toBe(2);
      expect(r.stderr).toContain("--commission");
    },
    SPAWN_TIMEOUT_MS,
  );

  test(
    "JSON --plain output is valid JSON without ANSI",
    () => {
      const file = writePine(GOOD);
      const r = runCli(["run", file, "--bars", "3", "--json", "--plain"], {
        FORCE_COLOR: "1",
        NO_COLOR: "",
      });
      expect(r.code).toBe(0);
      expect(r.stdout).not.toContain("\x1b");
      const payload = JSON.parse(r.stdout) as {
        plots: unknown[];
        count: number;
      };
      expect(payload.plots).toHaveLength(3);
      expect(payload.count).toBe(3);
    },
    SPAWN_TIMEOUT_MS,
  );

  test(
    "info does not leak env secrets",
    () => {
      const r = runCli(["info", "--plain"], {
        AWS_SECRET_ACCESS_KEY: "wJalrXUtnFEMI/K7MDENG",
        HOOX_TOKEN: "secret-token",
        API_KEY: "abc123",
      });
      expect(r.code).toBe(0);
      const payload = JSON.parse(r.stdout) as Record<string, unknown>;
      expect(Object.keys(payload).sort()).toEqual(
        [
          "bun",
          "docs",
          "mode",
          "name",
          "package",
          "rich",
          "runtime",
          "version",
        ].sort(),
      );
      const blob = JSON.stringify(payload);
      expect(blob).not.toContain("wJalrXUtnFEMI");
      expect(blob).not.toContain("secret-token");
      expect(blob).not.toMatch(/AWS|SECRET|TOKEN|API_KEY/i);
    },
    SPAWN_TIMEOUT_MS,
  );

  test(
    "run syntax error is exit 1 JSON with error and error_kind",
    () => {
      const file = writePine("plot(");
      const r = cli("run", file, "--bars", "2");
      expect(r.code).toBe(1);
      const payload = JSON.parse(r.stdout) as {
        error?: string;
        error_kind?: string;
      };
      expect(payload.error).toBeDefined();
      expect(payload.error_kind).toBe("parse");

      const compiled = cli("run", file, "--bars", "2", "--mode", "compile");
      expect(compiled.code).toBe(1);
      const compilePayload = JSON.parse(compiled.stdout) as {
        error_kind?: string;
      };
      expect(compilePayload.error_kind).toBe("compile");
    },
    SPAWN_TIMEOUT_MS,
  );

  test(
    "dump --plain honors --indent and clamps above MAX_INDENT",
    () => {
      const file = writePine(GOOD);
      const pretty = cli("dump", file);
      expect(pretty.code).toBe(0);
      expect(pretty.stdout).toContain("\n  body=");

      const raw = cli("dump", file, "--indent", "0");
      expect(raw.code).toBe(0);
      expect(raw.stdout.trim().split("\n")).toHaveLength(1);
      expect(raw.stdout).toContain("Script(body=");

      expect(
        parseArgs(["bun", "cli.ts", "dump", file, "--indent", "99"]).indent,
      ).toBe(MAX_INDENT);
      expect(
        parseArgs(["bun", "cli.ts", "dump", file, "--indent=4"]).indent,
      ).toBe(4);
    },
    SPAWN_TIMEOUT_MS,
  );

  test(
    "format --rich matches --plain output after ANSI strip",
    () => {
      const file = writePine(GOOD);
      const plain = cli("format", file);
      const rich = runCli(["format", file, "--rich"], {
        FORCE_COLOR: "",
        NO_COLOR: "",
      });
      expect(plain.code).toBe(0);
      expect(rich.code).toBe(0);
      expect(stripAnsi(rich.stdout)).toBe(plain.stdout);
    },
    SPAWN_TIMEOUT_MS,
  );

  test(
    "run --rich shows fills table and JSON includes strategy summary",
    () => {
      const dir = mkdtempSync(join(tmpdir(), "pyne-ts-cli-strat-"));
      const file = join(dir, "strat.pine");
      writeFileSync(
        file,
        `//@version=5
strategy("cli-strat", overlay=true)
if bar_index == 1
    strategy.entry("long", strategy.long, qty=1)
if bar_index == 4
    strategy.close("long")
plot(close)
`,
        "utf8",
      );
      const rich = runCli(["run", file, "--rich", "--bars", "8"], {
        FORCE_COLOR: "",
        NO_COLOR: "",
      });
      expect(rich.code).toBe(0);
      const out = stripAnsi(rich.stdout);
      expect(out).toContain("netprofit");
      expect(out).toContain("price");
      expect(out).toContain("buy");
      expect(out).toContain("sell");
      expect(out).toContain("long:close");

      const json = cli("run", file, "--bars", "8", "--commission", "0.001");
      expect(json.code).toBe(0);
      const payload = JSON.parse(json.stdout) as {
        fills?: unknown[];
        strategy?: { netprofit?: number };
      };
      expect(payload.fills).toHaveLength(2);
      expect(typeof payload.strategy?.netprofit).toBe("number");
    },
    SPAWN_TIMEOUT_MS,
  );

  test(
    "info and help reject extra positional arguments",
    () => {
      const info = cli("info", "extra");
      expect(info.code).toBe(2);
      expect(info.stderr).toContain("unexpected argument");
      expect(info.stdout).toBe("");

      const help = cli("help", "extra");
      expect(help.code).toBe(2);
      expect(help.stderr).toContain("unexpected argument");
    },
    SPAWN_TIMEOUT_MS,
  );

  test(
    "directory path is a usage error",
    () => {
      const dir = mkdtempSync(join(tmpdir(), "pyne-ts-cli-dir-"));
      const r = cli("check", dir);
      expect(r.code).toBe(2);
      expect(r.stderr).toContain("not a file");
      expect(r.stdout).toBe("");
      expect(hasStack(r.stderr)).toBe(false);
    },
    SPAWN_TIMEOUT_MS,
  );

  test(
    "negative broker numbers and invalid pyramiding are usage errors",
    () => {
      const file = writePine(GOOD);
      for (const flag of ["--commission", "--slippage"]) {
        const r = cli("run", file, "--bars", "1", flag, "-0.1");
        expect(r.code).toBe(2);
        expect(r.stderr).toContain(flag);
      }
      const pyrNeg = cli("run", file, "--bars", "1", "--pyramiding", "-1");
      expect(pyrNeg.code).toBe(2);
      expect(pyrNeg.stderr).toContain("--pyramiding");
      const pyrFloat = cli("run", file, "--bars", "1", "--pyramiding", "1.5");
      expect(pyrFloat.code).toBe(2);
      expect(pyrFloat.stderr).toContain("--pyramiding");
    },
    SPAWN_TIMEOUT_MS,
  );

  test(
    "--rich --json stays valid JSON without ANSI",
    () => {
      const file = writePine(GOOD);
      const r = runCli(["run", file, "--bars", "2", "--json", "--rich"], {
        FORCE_COLOR: "",
        NO_COLOR: "",
      });
      expect(r.code).toBe(0);
      expect(r.stdout).not.toContain("\x1b");
      const payload = JSON.parse(r.stdout) as { plots: unknown[] };
      expect(payload.plots).toHaveLength(2);
    },
    SPAWN_TIMEOUT_MS,
  );

  test(
    "help mentions --indent and --no-color",
    () => {
      const r = cli("--help");
      expect(r.code).toBe(0);
      expect(r.stdout).toContain("--indent");
      expect(r.stdout).toContain("--no-color");
      const h = cli("-h");
      expect(h.code).toBe(0);
      expect(h.stdout).toContain("usage:");
    },
    SPAWN_TIMEOUT_MS,
  );

  test(
    "rich panel borders align, wrap, and fit the terminal width",
    () => {
      const file = writePine(GOOD);
      const r = runCli(["dump", file, "--rich", "--indent", "0"], {
        FORCE_COLOR: "",
        NO_COLOR: "",
      });
      expect(r.code).toBe(0);
      const lines = stripAnsi(r.stdout).split("\n");
      const end = lines.findIndex((line) => line.startsWith("└"));
      expect(end).toBeGreaterThan(1);
      const panel = lines.slice(0, end + 1);
      const widths = panel.map((line) => visibleWidth(line));
      expect(new Set(widths).size).toBe(1);
      expect(widths[0]!).toBeLessThanOrEqual(80);
      expect(panel.join("\n").replace(/\s+/g, "")).toContain("Script(body=");
    },
    SPAWN_TIMEOUT_MS,
  );

  test(
    "closed stdout pipe exits cleanly without an EPIPE stack",
    () => {
      const proc = Bun.spawnSync(
        ["sh", "-c", "bun src/cli.ts --plain --help | head -n 1 >/dev/null"],
        {
          cwd: PYNE_TS,
          stdout: "pipe",
          stderr: "pipe",
          env: { ...process.env },
        },
      );
      expect(proc.exitCode ?? 1).toBe(0);
      const err = new TextDecoder().decode(proc.stderr);
      expect(err).not.toContain("EPIPE");
      expect(hasStack(err)).toBe(false);
    },
    SPAWN_TIMEOUT_MS,
  );
});

describe("cli parse helpers", () => {
  test("clampBars rejects NaN and caps at MAX_BARS", () => {
    expect(clampBars(20)).toBe(20);
    expect(clampBars(MAX_BARS + 1)).toBe(MAX_BARS);
    expect(clampBars(1_000_000)).toBe(MAX_BARS);
    expect(() => clampBars(Number.NaN)).toThrow(UsageError);
    expect(() => clampBars(Number.POSITIVE_INFINITY)).toThrow(UsageError);
  });

  test("parseArgs clamps --bars and parses broker numbers", () => {
    const got = parseArgs([
      "bun",
      "cli.ts",
      "run",
      "x.pine",
      "--bars",
      "200000",
      "--commission",
      "0.001",
    ]);
    expect(got.bars).toBe(MAX_BARS);
    expect(got.commission).toBe(0.001);
    expect(got.mode).toBe("interpret");
    expect(() =>
      parseArgs(["bun", "cli.ts", "run", "x.pine", "--bars", "NaN"]),
    ).toThrow(UsageError);
    expect(() =>
      parseArgs(["bun", "cli.ts", "run", "x.pine", "--slippage", "Infinity"]),
    ).toThrow(UsageError);
  });

  test("parseArgs --mode interpret|compile|auto", () => {
    expect(parseArgs(["bun", "cli.ts", "run", "x.pine"]).mode).toBe(
      "interpret",
    );
    expect(
      parseArgs(["bun", "cli.ts", "run", "x.pine", "--mode", "compile"]).mode,
    ).toBe("compile");
    expect(
      parseArgs(["bun", "cli.ts", "run", "x.pine", "--mode=auto"]).mode,
    ).toBe("auto");
  });

  test("parseArgs rejects invalid --mode and unknown flags", () => {
    expect(() =>
      parseArgs(["bun", "cli.ts", "run", "x.pine", "--mode", "numba"]),
    ).toThrow(UsageError);
    expect(() =>
      parseArgs(["bun", "cli.ts", "run", "x.pine", "--mode=jit"]),
    ).toThrow(UsageError);
    expect(() =>
      parseArgs(["bun", "cli.ts", "run", "x.pine", "--mode"]),
    ).toThrow(UsageError);
    expect(() =>
      parseArgs([
        "bun",
        "cli.ts",
        "run",
        "x.pine",
        "--mode",
        "compile",
        "--nope",
      ]),
    ).toThrow(UsageError);
  });

  test("resolveUserFile keeps absolute paths and joins relative to cwd", () => {
    expect(resolveUserFile("/tmp/script.pine")).toBe("/tmp/script.pine");
    expect(resolveUserFile("script.pine")).toBe(
      join(process.cwd(), "script.pine"),
    );
    expect(() => resolveUserFile("")).toThrow(UsageError);
  });

  test("resolveUserFile rejects NUL bytes as invalid paths", () => {
    expect(() => resolveUserFile("a\0b")).toThrow(UsageError);
    try {
      resolveUserFile("a\0b");
      throw new Error("expected resolveUserFile to throw");
    } catch (err) {
      expect(err).toBeInstanceOf(UsageError);
      expect((err as Error).message).toContain("invalid file path");
    }
  });

  test("parseArgs supports --, = forms, ordering, and missing values", () => {
    const got = parseArgs([
      "bun",
      "cli.ts",
      "run",
      "--bars=5",
      "--mode=compile",
      "x.pine",
    ]);
    expect(got.bars).toBe(5);
    expect(got.mode).toBe("compile");
    expect(got.file).toBe("x.pine");

    const dash = parseArgs(["bun", "cli.ts", "run", "--", "--weird.pine"]);
    expect(dash.file).toBe("--weird.pine");
    expect(parseArgs(["bun", "cli.ts", "--", "run", "x.pine"]).cmd).toBe("run");

    for (const flag of [
      "--bars",
      "--mode",
      "--indent",
      "--commission",
      "--slippage",
      "--pyramiding",
    ]) {
      expect(() => parseArgs(["bun", "cli.ts", "run", "x.pine", flag])).toThrow(
        UsageError,
      );
      expect(() =>
        parseArgs(["bun", "cli.ts", "run", "x.pine", `${flag}=`]),
      ).toThrow(UsageError);
    }
    expect(() =>
      parseArgs(["bun", "cli.ts", "run", "x.pine", "--bars", "-1"]),
    ).toThrow(UsageError);
    expect(() =>
      parseArgs(["bun", "cli.ts", "run", "x.pine", "--commission", "-1"]),
    ).toThrow(UsageError);
    expect(() =>
      parseArgs(["bun", "cli.ts", "run", "x.pine", "--slippage", "-1"]),
    ).toThrow(UsageError);
    expect(() =>
      parseArgs(["bun", "cli.ts", "run", "x.pine", "--pyramiding", "-1"]),
    ).toThrow(UsageError);
  });
});
