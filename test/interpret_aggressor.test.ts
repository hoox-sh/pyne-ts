/**
 * Copyright (C) 2024-2026 jango_blockchained
 * SPDX-License-Identifier: AGPL-3.0-or-later
 *
 * November 2026 aggressor detection (`aggressor_side`, `aggressor.buy` /
 * `aggressor.sell`) plus the February 2025 bid/ask quote ingestion —
 * PYNE 0.7.7 parity (Python `tests/test_aggressor_detection.py`,
 * `Runtime.update_aggressor_side` / `_host_extra_columns`).
 */
import { describe, expect, test } from "bun:test";
import { Runtime, type OHLCVBar } from "../src/index.ts";

function bars(count: number, extra: Record<string, unknown> = {}): OHLCVBar[] {
  return Array.from({ length: count }, (_, i) => ({
    time: 1_700_000_000_000 + i * 60_000,
    open: 100 + i,
    high: 101 + i,
    low: 99 + i,
    close: 100.5 + i,
    volume: 10 + i,
    ...extra,
  }));
}

const SRC =
  'plot(aggressor.buy, "buy")\nplot(aggressor.sell, "sell")\nplot(aggressor_side, "side")\n';

describe("aggressor constants", () => {
  test("aggressor.buy == 1 and aggressor.sell == 2", () => {
    const out = new Runtime("TEST", { timeframe: "1T" }).run(SRC, bars(4));
    expect(out.error).toBeUndefined();
    expect(out.series.buy).toEqual([1, 1, 1, 1]);
    expect(out.series.sell).toEqual([2, 2, 2, 2]);
  });
});

describe("aggressor_side host ingestion", () => {
  test("on 1T a per-bar aggressor_side value is exposed", () => {
    for (const [value, expected] of [
      [1, 1],
      [2, 2],
    ] as const) {
      const out = new Runtime("TEST", { timeframe: "1T" }).run(
        SRC,
        bars(4, { aggressor_side: value }),
      );
      expect(out.error).toBeUndefined();
      expect(out.series.side).toEqual([expected, expected, expected, expected]);
    }
  });

  test("a 1T bar without an aggressor_side key stays na", () => {
    const out = new Runtime("TEST", { timeframe: "1T" }).run(SRC, bars(3));
    expect(out.error).toBeUndefined();
    expect(out.series.side).toEqual([null, null, null]);
  });

  test("a non-1T timeframe ignores a provided aggressor_side", () => {
    const out = new Runtime("TEST", { timeframe: "5" }).run(
      SRC,
      bars(3, { aggressor_side: 1 }),
    );
    expect(out.error).toBeUndefined();
    expect(out.series.side).toEqual([null, null, null]);
  });

  test("an unknown aggressor value (3) stays na", () => {
    const out = new Runtime("TEST", { timeframe: "1T" }).run(
      SRC,
      bars(4, { aggressor_side: 3 }),
    );
    expect(out.error).toBeUndefined();
    expect(out.series.side).toEqual([null, null, null, null]);
  });

  test("per-bar values change per bar (no carry-forward)", () => {
    const data = bars(4);
    (data[1] as Record<string, unknown>).aggressor_side = 1;
    (data[2] as Record<string, unknown>).aggressor_side = 2;
    const out = new Runtime("TEST", { timeframe: "1T" }).run(SRC, data);
    expect(out.error).toBeUndefined();
    expect(out.series.side).toEqual([null, 1, 2, null]);
  });
});

describe("bid / ask quote ingestion (Feb 2025)", () => {
  const QUOTE_SRC = 'plot(bid, "b")\nplot(ask, "a")\n';

  test("quotes are carried forward after the first bar that has them", () => {
    const data = bars(4);
    (data[2] as Record<string, unknown>).bid = 42;
    (data[2] as Record<string, unknown>).ask = 43;
    const out = new Runtime("TEST", { timeframe: "1T" }).run(QUOTE_SRC, data);
    expect(out.error).toBeUndefined();
    expect(out.series.b).toEqual([null, null, 42, 42]);
    expect(out.series.a).toEqual([null, null, 43, 43]);
  });

  test("a present non-finite quote resets to na", () => {
    const data = bars(3);
    (data[0] as Record<string, unknown>).bid = 42;
    (data[2] as Record<string, unknown>).bid = Number.NaN;
    const out = new Runtime("TEST", { timeframe: "1T" }).run(QUOTE_SRC, data);
    expect(out.error).toBeUndefined();
    expect(out.series.b).toEqual([42, 42, null]);
  });

  test("omitted quotes stay na — never invented", () => {
    const out = new Runtime("TEST", { timeframe: "1T" }).run(
      QUOTE_SRC,
      bars(3),
    );
    expect(out.error).toBeUndefined();
    expect(out.series.b).toEqual([null, null, null]);
    expect(out.series.a).toEqual([null, null, null]);
  });
});
