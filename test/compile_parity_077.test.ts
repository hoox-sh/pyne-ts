/**
 * Copyright (C) 2024-2026 jango_blockchained
 * SPDX-License-Identifier: AGPL-3.0-or-later
 *
 * PYNE 0.7.7 parity on the JS-emit compile backend: `time()` / `time_close()`
 * timeframe buckets + `bars_back` / `timeframe_bars_back` (Python
 * `_emit_time_or_close`, `pine_time_call`, `pine_time_shift`), the Nov 2026
 * aggressor detection and Feb 2025 bid/ask host columns (Python
 * `host_columns.py` / `_host_extra_columns`), and the unresolved-import stub
 * `size` lowering (Python `_StubLib` / `library_stub_vars`).
 *
 * Every case runs on both hosts and asserts identical series (the Python
 * SoT suites are dual-host for the same reason).
 */
import { describe, expect, test } from "bun:test";
import { Runtime, transpile, type OHLCVBar } from "../src/index.ts";

const T0 = 1_704_067_200_000;
const STEP_15 = 15 * 60 * 1000;
const HOUR = 3_600_000;

function bars15m(n = 8): OHLCVBar[] {
  return Array.from({ length: n }, (_, i) => ({
    time: T0 + i * STEP_15,
    open: 100 + i,
    high: 101 + i,
    low: 99 + i,
    close: 100 + i,
    volume: 1,
  }));
}

/** Both hosts must produce the same series; compile errors must agree. */
function bothHosts(
  src: string,
  bars: OHLCVBar[],
  timeframe = "15",
): {
  interpret: Record<string, Array<number | null>>;
  compile: Record<string, Array<number | null>>;
  error?: { interpret?: string; compile?: string };
} {
  const interp = new Runtime("TBB", { timeframe }).run(src, bars);
  const comp = new Runtime("TBB", { timeframe, mode: "compile" }).run(
    src,
    bars,
  );
  if (interp.error == null && comp.error == null) {
    expect(comp.mode).toBe("compile");
    expect(comp.series).toEqual(interp.series);
  } else {
    expect(comp.error).toBe(interp.error);
    expect(comp.error_kind).toBe(interp.error_kind);
  }
  return {
    interpret: interp.series as Record<string, Array<number | null>>,
    compile: comp.series as Record<string, Array<number | null>>,
    error: { interpret: interp.error, compile: comp.error },
  };
}

describe("compile time() / time_close() bars-back parity", () => {
  test("chart timeframe_bars_back and bars_back agree on both hosts", () => {
    const bars = bars15m();
    const { compile } = bothHosts(
      '//@version=6\nindicator("t")\n' +
        'plot(time, "bare")\n' +
        'plot(time(timeframe.period, timeframe_bars_back=2), "t_back2")\n' +
        'plot(time(timeframe.period, timeframe_bars_back=-1), "t_fwd1")\n' +
        'plot(time(timeframe.period, bars_back=1), "t_b1")\n' +
        'plot(time_close(timeframe.period, bars_back=2), "tc_b2")\n',
      bars,
    );
    const o = bars.map((b) => b.time!);
    const at = (i: number): number => o[Math.max(0, i - 1)] ?? o[0]!;
    expect(compile.bare).toEqual(o);
    expect(compile.t_back2).toEqual(o.map((t) => t - 2 * STEP_15));
    expect(compile.t_fwd1).toEqual(o.map((t) => t + STEP_15));
    expect(compile.t_b1).toEqual(o.map((_, i) => at(i)));
  });

  test("coarser timeframe buckets and combined order agree on both hosts", () => {
    const bars = bars15m();
    const { compile } = bothHosts(
      '//@version=6\nindicator("t")\n' +
        'plot(time("60"), "h")\n' +
        'plot(time("60", timeframe_bars_back=1), "h_back1")\n' +
        'plot(time_close("60", timeframe_bars_back=1), "hc_back1")\n' +
        'plot(time("60", bars_back=1, timeframe_bars_back=1), "h_b1_tf1")\n' +
        'plot(time("60", "0930-1600", "UTC", 1, 2), "pos5")\n' +
        'plot(time(timeframe="60", timeframe_bars_back=2), "h_kw")\n',
      bars,
    );
    const o = bars.map((b) => b.time!);
    const h = o.map((t) => Math.floor(t / HOUR) * HOUR);
    const openAt = (i: number): number => o[Math.max(0, i - 1)] ?? o[0]!;
    expect(compile.h).toEqual(h);
    expect(compile.h_back1).toEqual(h.map((x) => x - HOUR));
    expect(compile.hc_back1).toEqual(h);
    expect(compile.h_b1_tf1).toEqual(
      o.map((_, i) => Math.floor(openAt(i) / HOUR) * HOUR - HOUR),
    );
    expect(compile.pos5).toEqual(
      o.map((_, i) => Math.floor(openAt(i) / HOUR) * HOUR - 2 * HOUR),
    );
    expect(compile.h_kw).toEqual(h.map((x) => x - 2 * HOUR));
  });

  test("finer / extra-args / unknown-kwarg errors agree on both hosts", () => {
    bothHosts('//@version=6\nindicator("t")\nplot(time("5"), "t")', bars15m(3));
    bothHosts(
      '//@version=6\nindicator("t")\nplot(time_close("5"), "t")',
      bars15m(3),
    );
    bothHosts(
      '//@version=6\nindicator("t")\nplot(time("60", "0930-1600", "UTC", 1, 2, 3), "t")',
      bars15m(3),
    );
    bothHosts(
      '//@version=6\nindicator("t")\nplot(time("60", bogus=1), "t")',
      bars15m(3),
    );
  });

  test("foreign-time lowering emits the shift helper (pine_time_shift analog)", () => {
    const code = transpile(
      '//@version=6\nindicator("t")\n' +
        'plot(time("60", bars_back=1, timeframe_bars_back=2))\n' +
        'plot(time_close("60", bars_back=1))\n',
    );
    // Both calls shift time_arr (the bucket base); time_close additionally
    // shifts the chart-close base (Python: 3 pine_time_shift / 2 pine_time_call).
    expect(code.split("__h.timeShift(").length - 1).toBe(2);
    expect(code.split("__h.timeCloseShift(").length - 1).toBe(1);
    expect(code.split("__h.timeCall(").length - 1).toBe(2);
  });

  test("timeframe.period is the configured chart tf on both hosts", () => {
    const bars = bars15m(4);
    const { compile } = bothHosts(
      '//@version=6\nindicator("t")\nplot(timeframe.period == "15" ? 1 : 0, "p")\n',
      bars,
    );
    expect(compile.p).toEqual([1, 1, 1, 1]);
  });
});

describe("compile host columns (aggressor_side / bid / ask)", () => {
  const SRC =
    'plot(aggressor.buy, "buy")\nplot(aggressor.sell, "sell")\nplot(aggressor_side, "side")\nplot(bid, "b")\nplot(ask, "a")\n';

  function tickBars(n: number): OHLCVBar[] {
    return Array.from({ length: n }, (_, i) => ({
      time: 1_700_000_000_000 + i * 60_000,
      open: 100 + i,
      high: 101 + i,
      low: 99 + i,
      close: 100.5 + i,
      volume: 10,
    }));
  }

  test("constants lower to 1/2 and the side column transports on 1T", () => {
    const bars = tickBars(3);
    (bars[1] as Record<string, unknown>).aggressor_side = 1;
    const { compile } = bothHosts(SRC, bars, "1T");
    expect(compile.buy).toEqual([1, 1, 1]);
    expect(compile.sell).toEqual([2, 2, 2]);
    expect(compile.side).toEqual([null, 1, null]);
  });

  test("without a column the side stays na on both hosts", () => {
    const { compile } = bothHosts(SRC, tickBars(3), "1T");
    expect(compile.side).toEqual([null, null, null]);
    expect(compile.b).toEqual([null, null, null]);
  });

  test("bid / ask carry-forward agrees on both hosts", () => {
    const bars = tickBars(4);
    (bars[2] as Record<string, unknown>).bid = 42;
    (bars[2] as Record<string, unknown>).ask = 43;
    const { compile } = bothHosts(SRC, bars, "1T");
    expect(compile.b).toEqual([null, null, 42, 42]);
    expect(compile.a).toEqual([null, null, 43, 43]);
  });

  test("a non-1T timeframe ignores the aggressor column on both hosts", () => {
    const bars = tickBars(3);
    for (const b of bars) (b as Record<string, unknown>).aggressor_side = 1;
    const { compile } = bothHosts(SRC, bars, "5");
    expect(compile.side).toEqual([null, null, null]);
  });

  test("a script shadowing bid keeps its own series", () => {
    const { compile } = bothHosts(
      '//@version=6\nindicator("t")\nbid = close\nplot(bid, "b")\n',
      tickBars(3),
      "1T",
    );
    expect(compile.b).toEqual([100.5, 101.5, 102.5]);
  });

  test("host-column reads appear in the generated signature", () => {
    const code = transpile(
      '//@version=6\nindicator("t")\nplot(aggressor_side, "s")\nplot(bid, "b")\n',
    );
    expect(code).toContain(
      "function execute_script_compiled(open_arr, high_arr, low_arr, close_arr, vol_arr, time_arr, __h, aggressor_side_arr, bid_arr)",
    );
  });
});

describe("compile unresolved-import stub lowering", () => {
  const IMPORT = "import ns/Lib/1 as lib\n";
  const BARS = bars15m(3);

  test("stub.size() lowers to 0 on both hosts", () => {
    const { compile } = bothHosts(
      '//@version=6\nindicator("t")\n' +
        IMPORT +
        "z = lib.newInstance()\n" +
        'plot(z.pivots.size(), "sz")\n' +
        'plot(z.pivots.length(), "len")\n',
      BARS,
    );
    expect(compile.sz).toEqual([0, 0, 0]);
    expect(compile.len).toEqual([0, 0, 0]);
  });

  test("array.size(stub) namespace and keyword forms lower to 0", () => {
    const { compile } = bothHosts(
      '//@version=6\nindicator("t")\n' +
        IMPORT +
        "z = lib.newInstance()\n" +
        'plot(array.size(z.pivots), "asz")\n' +
        'plot(array.size(id=z.pivots), "aszkw")\n',
      BARS,
    );
    expect(compile.asz).toEqual([0, 0, 0]);
    expect(compile.aszkw).toEqual([0, 0, 0]);
  });

  test("a stub held in a UDT field lowers to 0 on both hosts", () => {
    const { compile } = bothHosts(
      '//@version=6\nindicator("t")\n' +
        IMPORT +
        "type Box\n" +
        "    float pad = 1.0\n" +
        "    zigzag.ZigZag s = lib.newInstance()\n" +
        "b = Box.new()\n" +
        'plot(b.s.pivots.size(), "usz")\n' +
        'plot(array.size(b.s.pivots), "uasz")\n',
      BARS,
    );
    expect(compile.usz).toEqual([0, 0, 0]);
    expect(compile.uasz).toEqual([0, 0, 0]);
  });

  test("a genuine na array id stays na on both hosts", () => {
    const { compile } = bothHosts(
      '//@version=6\nindicator("t")\nx = na\nplot(array.size(x), "sz")\n',
      BARS,
    );
    expect(compile.sz).toEqual([null, null, null]);
  });
});
