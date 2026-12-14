/**
 * Copyright (C) 2024-2026 jango_blockchained
 * SPDX-License-Identifier: AGPL-3.0-or-later
 *
 * Unresolved-import chainable stub semantics (Python evaluator `_StubLib`) —
 * PYNE 0.7.7 parity (Python `tests/test_compile_array_size_na_udt.py` and the
 * `array.size(stub)` / stub-UDT-field / `.update()` fixes).
 */
import { describe, expect, test } from "bun:test";
import { Runtime, type OHLCVBar } from "../src/index.ts";

const BARS: OHLCVBar[] = Array.from({ length: 3 }, (_, i) => ({
  time: 1_700_000_000_000 + i * 60_000,
  open: 100 + i,
  high: 101 + i,
  low: 99 + i,
  close: 100.5 + i,
  volume: 10,
}));

function run(src: string): Record<string, Array<number | null>> {
  const out = new Runtime("TEST").run(src, BARS);
  expect(out.error).toBeUndefined();
  return out.series as Record<string, Array<number | null>>;
}

const IMPORT = "import ns/Lib/1 as lib\n";

describe("unresolved import stub chains", () => {
  test("stub.size() / .length() / .len() are 0 (empty collection)", () => {
    const got = run(
      '//@version=6\nindicator("t")\n' +
        IMPORT +
        "z = lib.newInstance()\n" +
        'plot(z.pivots.size(), "sz")\n' +
        'plot(z.pivots.length(), "len")\n' +
        'plot(z.pivots.len(), "l")\n',
    );
    expect(got.sz).toEqual([0, 0, 0]);
    expect(got.len).toEqual([0, 0, 0]);
    expect(got.l).toEqual([0, 0, 0]);
  });

  test("array.size(stub) namespace form matches the method form 0", () => {
    const got = run(
      '//@version=6\nindicator("t")\n' +
        IMPORT +
        "z = lib.newInstance()\n" +
        'plot(array.size(z.pivots), "asz")\n' +
        'plot(array.size(id=z.pivots), "aszkw")\n' +
        'plot(array.size(z), "aszdirect")\n',
    );
    expect(got.asz).toEqual([0, 0, 0]);
    expect(got.aszkw).toEqual([0, 0, 0]);
    expect(got.aszdirect).toEqual([0, 0, 0]);
  });

  test("size() on a stub held in a UDT field is 0, not na", () => {
    const got = run(
      '//@version=6\nindicator("t")\n' +
        IMPORT +
        "type Box\n" +
        "    float pad = 1.0\n" +
        "    zigzag.ZigZag s = lib.newInstance()\n" +
        "b = Box.new()\n" +
        'plot(b.s.pivots.size(), "usz")\n' +
        'plot(array.size(b.s.pivots), "uasz")\n',
    );
    expect(got.usz).toEqual([0, 0, 0]);
    expect(got.uasz).toEqual([0, 0, 0]);
  });

  test("unknown member calls plot na (stub chain, not a TypeError)", () => {
    const got = run(
      '//@version=6\nindicator("t")\n' +
        IMPORT +
        "z = lib.newInstance()\n" +
        'plot(z.update(), "upd")\n' +
        'plot(z.foo.bar.baz(), "deep")\n' +
        'plot(z, "raw")\n',
    );
    expect(got.upd).toEqual([null, null, null]);
    expect(got.deep).toEqual([null, null, null]);
    expect(got.raw).toEqual([null, null, null]);
  });

  test("stub arithmetic yields the other operand (dunder add/sub)", () => {
    const got = run(
      '//@version=6\nindicator("t")\n' +
        IMPORT +
        "z = lib.newInstance()\n" +
        'plot(z.foo + 5, "add")\n' +
        'plot(5 + z.foo, "radd")\n' +
        'plot(z.foo - 2, "sub")\n' +
        'plot(10 - z.foo, "rsub")\n',
    );
    expect(got.add).toEqual([5, 5, 5]);
    expect(got.radd).toEqual([5, 5, 5]);
    expect(got.sub).toEqual([2, 2, 2]);
    expect(got.rsub).toEqual([10, 10, 10]);
  });

  test("multi-assign unpacking of a stub binds every destination to na", () => {
    const got = run(
      '//@version=6\nindicator("t")\n' +
        IMPORT +
        "z = lib.newInstance()\n" +
        "[a1, a2] = z.multi()\n" +
        'plot(a1, "u1")\n' +
        'plot(a2, "u2")\n',
    );
    expect(got.u1).toEqual([null, null, null]);
    expect(got.u2).toEqual([null, null, null]);
  });

  test("a stub is falsy (Python _StubLib.__bool__)", () => {
    const got = run(
      '//@version=6\nindicator("t")\n' +
        IMPORT +
        "z = lib.newInstance()\n" +
        "x = 0\n" +
        "if z\n" +
        "    x = 1\n" +
        'plot(x, "x")\n',
    );
    expect(got.x).toEqual([0, 0, 0]);
  });

  test("known stub exports still resolve (ArrayExtension polyfills)", () => {
    const got = run(
      '//@version=6\nindicator("t")\n' +
        IMPORT +
        "import TradingView/ArrayExtension/1 as ae\n" +
        'plot(ae.index_2d_to_1d(10, 5, 2, 3), "i2d")\n' +
        'plot(array.size(lib.newInstance().pivots), "zero")\n',
    );
    expect(got.i2d).toEqual([13, 13, 13]);
    expect(got.zero).toEqual([0, 0, 0]);
  });

  test("a registered library keeps resolving real exports", () => {
    const rt = new Runtime("TEST");
    rt.registerLibrarySource(
      "User",
      "Geom",
      1,
      '//@version=5\nlibrary("Geom")\nexport add1(float x) =>\n    x + 1\n',
    );
    const out = rt.run(
      '//@version=5\nindicator("t")\nimport User/Geom/1 as g\nplot(g.add1(close), "v")\n',
      BARS,
    );
    expect(out.error).toBeUndefined();
    expect(out.series.v).toEqual(BARS.map((b) => (b.close ?? 0) + 1));
  });
});
