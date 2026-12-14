/**
 * Copyright (C) 2024-2026 jango_blockchained
 * SPDX-License-Identifier: AGPL-3.0-or-later
 *
 * `time()` / `time_close()` timeframe buckets, `bars_back`, and
 * `timeframe_bars_back` — PYNE 0.7.7 parity (Python
 * `tests/test_timeframe_bars_back.py`, `_eval_time_call` / `_eval_time_builtin`).
 */
import { describe, expect, test } from "bun:test";
import { Runtime, type OHLCVBar } from "../src/index.ts";

// 2024-01-01 00:00 UTC, aligned to the hour and to 15 minutes.
const T0 = 1_704_067_200_000;
const STEP_15 = 15 * 60 * 1000;
const HOUR = 3_600_000;
const DAY = 86_400_000;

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

const opens = (bars: OHLCVBar[]): Array<number | null> =>
  bars.map((b) => b.time ?? null);
const closes = (bars: OHLCVBar[]): Array<number | null> => {
  const o = opens(bars);
  return [...o.slice(1), (o[o.length - 1] ?? 0) + DAY];
};
const hours = (bars: OHLCVBar[]): Array<number | null> =>
  opens(bars).map((t) => Math.floor((t ?? 0) / HOUR) * HOUR);

function run(
  src: string,
  bars: OHLCVBar[],
  timeframe = "15",
): Record<string, Array<number | null>> {
  const out = new Runtime("TBB", { timeframe }).run(src, bars);
  expect(out.error).toBeUndefined();
  return out.series as Record<string, Array<number | null>>;
}

describe("time() / time_close() chart timeframe bars_back", () => {
  test("timeframe_bars_back shifts by chart bucket width on both directions", () => {
    const bars = bars15m();
    const got = run(
      '//@version=6\nindicator("t")\n' +
        'plot(time, "bare")\n' +
        'plot(time(timeframe.period, timeframe_bars_back=2), "t_back2")\n' +
        'plot(time(timeframe.period, timeframe_bars_back=-1), "t_fwd1")\n' +
        'plot(time_close(timeframe.period, timeframe_bars_back=2), "tc_back2")\n' +
        'plot(time_close(timeframe.period, timeframe_bars_back=-1), "tc_fwd1")\n',
      bars,
    );
    const o = opens(bars);
    const c = closes(bars);
    expect(got.bare).toEqual(o);
    expect(got.t_back2).toEqual(o.map((t) => t! - 2 * STEP_15));
    expect(got.t_fwd1).toEqual(o.map((t) => t! + STEP_15));
    expect(got.tc_back2).toEqual(c.map((t) => t! - 2 * STEP_15));
    expect(got.tc_fwd1).toEqual(c.map((t) => t! + STEP_15));
  });

  test("chart bars_back indexes the time series with clamping", () => {
    const bars = bars15m();
    const got = run(
      '//@version=6\nindicator("t")\n' +
        'plot(time, "bare")\n' +
        'plot(time(timeframe.period, bars_back=1), "t_b1")\n' +
        'plot(time(timeframe.period, bars_back=3), "t_b3")\n' +
        'plot(time_close(timeframe.period, bars_back=1), "tc_b1")\n' +
        'plot(time_close(timeframe.period, bars_back=2), "tc_b2")\n' +
        'plot(time(timeframe.period, bars_back=-1), "t_fwd_clamp")\n',
      bars,
    );
    const o = opens(bars);
    const c = closes(bars);
    const at = (
      values: Array<number | null>,
      i: number,
      back: number,
    ): number | null => values[Math.max(0, i - back)] ?? null;
    expect(got.bare).toEqual(o);
    expect(got.t_b1).toEqual(o.map((_, i) => at(o, i, 1)));
    expect(got.t_b3).toEqual(o.map((_, i) => at(o, i, 3)));
    expect(got.tc_b1).toEqual(c.map((_, i) => at(c, i, 1)));
    expect(got.tc_b2).toEqual(c.map((_, i) => at(c, i, 2)));
    // A negative chart shift clamps to the current bar (no future samples).
    expect(got.t_fwd_clamp).toEqual(o);
  });
});

describe("time() / time_close() coarser timeframe buckets", () => {
  test("bucket start, timeframe_bars_back, and keyword form", () => {
    const bars = bars15m();
    const got = run(
      '//@version=6\nindicator("t")\n' +
        'plot(time("60"), "h")\n' +
        'plot(time("60", timeframe_bars_back=1), "h_back1")\n' +
        'plot(time("60", timeframe_bars_back=-1), "h_fwd1")\n' +
        'plot(time("60", timeframe_bars_back=3), "h_back3")\n' +
        'plot(time_close("60", timeframe_bars_back=1), "hc_back1")\n' +
        'plot(time_close("60", timeframe_bars_back=-1), "hc_fwd1")\n' +
        'plot(time(timeframe="60", timeframe_bars_back=2), "h_kw")\n',
      bars,
    );
    const h = hours(bars);
    expect(got.h).toEqual(h);
    expect(got.h_back1).toEqual(h.map((x) => x! - HOUR));
    expect(got.h_fwd1).toEqual(h.map((x) => x! + HOUR));
    expect(got.h_back3).toEqual(h.map((x) => x! - 3 * HOUR));
    // time_close returns the shifted bucket end: (start - N*width) + width.
    expect(got.hc_back1).toEqual(h);
    expect(got.hc_fwd1).toEqual(h.map((x) => x! + 2 * HOUR));
    expect(got.h_kw).toEqual(h.map((x) => x! - 2 * HOUR));
  });

  test("bars_back applies before timeframe_bars_back (positional + keyword)", () => {
    const bars = bars15m();
    const got = run(
      '//@version=6\nindicator("t")\n' +
        'plot(time("60", bars_back=1, timeframe_bars_back=1), "h_b1_tf1")\n' +
        'plot(time("60", bars_back=1, timeframe_bars_back=-1), "h_b1_tff1")\n' +
        'plot(time_close("60", bars_back=2, timeframe_bars_back=1), "hc_b2_tf1")\n' +
        'plot(time("60", "0930-1600", "UTC", 1, 2), "pos5")\n' +
        'plot(time_close("60", "0930-1600", "UTC", 1, 2), "tc_pos5")\n',
      bars,
    );
    const o = opens(bars);
    const shiftedOpen = (i: number, back: number) => o[Math.max(0, i - back)]!;
    const shiftedHour = (i: number, back: number) =>
      Math.floor(shiftedOpen(i, back) / HOUR) * HOUR;
    expect(got.h_b1_tf1).toEqual(o.map((_, i) => shiftedHour(i, 1) - HOUR));
    expect(got.h_b1_tff1).toEqual(o.map((_, i) => shiftedHour(i, 1) + HOUR));
    expect(got.hc_b2_tf1).toEqual(o.map((_, i) => shiftedHour(i, 2)));
    expect(got.pos5).toEqual(o.map((_, i) => shiftedHour(i, 1) - 2 * HOUR));
    expect(got.tc_pos5).toEqual(o.map((_, i) => shiftedHour(i, 1) - HOUR));
  });

  test("na bars_back counts are ignored", () => {
    const bars = bars15m();
    const got = run(
      '//@version=6\nindicator("t")\n' +
        'plot(time("60", timeframe_bars_back=na), "h")\n' +
        'plot(time(timeframe.period, bars_back=na), "t")\n',
      bars,
    );
    expect(got.h).toEqual(hours(bars));
    expect(got.t).toEqual(opens(bars));
  });

  test("chart-equivalent aliases resolve (60 on a 60 chart)", () => {
    const bars = bars15m();
    const got = run(
      '//@version=6\nindicator("t")\nplot(time("1H"), "h")\nplot(time(60), "n")\n',
      bars,
      "60",
    );
    expect(got.h).toEqual(opens(bars));
    expect(got.n).toEqual(opens(bars));
  });

  test("daily bucket on seconds-stamped chart stays in the host unit", () => {
    // Seconds-stamped bars (< 1e11) keep second-unit bucket math.
    const secBars: OHLCVBar[] = Array.from({ length: 6 }, (_, i) => ({
      time: 1_704_067_200 + i * 900,
      open: 1,
      high: 2,
      low: 0.5,
      close: 1.5,
      volume: 1,
    }));
    const got = run(
      '//@version=6\nindicator("t")\nplot(time("D"), "d")\nplot(time("D", timeframe_bars_back=1), "d1")\n',
      secBars,
      "15",
    );
    const daySec = Math.floor(1_704_067_200 / 86_400) * 86_400;
    expect(got.d).toEqual(secBars.map(() => daySec));
    expect(got.d1).toEqual(secBars.map(() => daySec - 86_400));
  });
});

describe("time() / time_close() feed errors", () => {
  test("a finer or unknown timeframe raises the shared feed error", () => {
    const out = new Runtime("TBB", { timeframe: "15" }).run(
      '//@version=6\nindicator("t")\nplot(time("5"), "t")',
      bars15m(3),
    );
    expect(out.error).toBe("time() cannot use timeframe '5' on this bar feed");
    expect(out.error_kind).toBe("runtime");
  });

  test("a na timeframe raises the shared feed error", () => {
    const out = new Runtime("TBB", { timeframe: "15" }).run(
      '//@version=6\nindicator("t")\nplot(time(na), "t")',
      bars15m(3),
    );
    expect(out.error).toBe("time() cannot use timeframe 'na' on this bar feed");
  });

  test("more than five positional args raise on both spellings", () => {
    for (const fname of ["time", "time_close"]) {
      const out = new Runtime("TBB", { timeframe: "15" }).run(
        `//@version=6\nindicator("t")\nplot(${fname}("60", "0930-1600", "UTC", 1, 2, 3), "t")`,
        bars15m(3),
      );
      expect(out.error).toBe(
        `${fname}() cannot use extra arguments on this bar feed`,
      );
      expect(out.error_kind).toBe("runtime");
    }
  });

  test("an unknown kwarg raises with the kwarg name in the message", () => {
    const out = new Runtime("TBB", { timeframe: "15" }).run(
      '//@version=6\nindicator("t")\nplot(time("60", bogus=1), "t")',
      bars15m(3),
    );
    expect(out.error).toBe("time() cannot use bogus on this bar feed");
  });

  test("session and timezone are accepted but ignored", () => {
    const bars = bars15m();
    const got = run(
      '//@version=6\nindicator("t")\n' +
        'plot(time("60", "0930-1600"), "s")\n' +
        'plot(time("60", "0930-1600", "America/New_York"), "z")\n',
      bars,
    );
    expect(got.s).toEqual(hours(bars));
    expect(got.z).toEqual(hours(bars));
  });
});

describe("time() / time_close() bare forms", () => {
  test("zero-arg calls return the chart stamps", () => {
    const bars = bars15m();
    const got = run(
      '//@version=6\nindicator("t")\nplot(time(), "t")\nplot(time_close(), "tc")\n',
      bars,
    );
    expect(got.t).toEqual(opens(bars));
    expect(got.tc).toEqual(closes(bars));
  });
});
