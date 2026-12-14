/**
 * Copyright (C) 2024-2026 jango_blockchained
 * SPDX-License-Identifier: AGPL-3.0-or-later
 *
 * Named per-bar host columns transported into compiled scripts
 * (Python `pynescript/host_columns.py` + `runtime.host._host_extra_columns`).
 *
 * A host supplies one numeric series per name. A compiled script that reads
 * the bare name gets `<name>_arr[__bar_idx]` from that series, or `na` when
 * the host omits it. The same names are exposed per bar in the interpret
 * context (beginBar) so both backends agree.
 *
 * This module is deliberately dependency-free: the compile engine, the
 * interpret host packer, and the emit all import it, and it must never pull
 * in the evaluator or the compile backend.
 */

/** First consumers: aggressor detection (Nov 2026) and bid/ask (Feb 2025). */
export const HOST_COLUMN_NAMES: readonly string[] = [
  "aggressor_side",
  "bid",
  "ask",
];

/** Generated array parameter name for a host column. */
export function hostColumnArrayName(name: string): string {
  return `${name}_arr`;
}

/** Bars as the host sees them: OHLCV plus optional quote / aggressor keys. */
export type HostColumnBar = {
  bid?: number | null | undefined;
  ask?: number | null | undefined;
  aggressor_side?: number | undefined;
};

/**
 * Build per-bar host columns for the compile path.
 *
 * Mirrors interpret semantics (beginBar) so both backends agree:
 *
 * - `aggressor_side` — only on the `1T` timeframe; 1/2 per bar, `na`
 *   otherwise (no carry-forward).
 * - `bid` / `ask` — the bar's value when the key is present (non-numeric or
 *   `na` resets to `na`), otherwise the last seen value (`na` before the
 *   first key).
 *
 * Only the requested names are built; missing keys in the result stay all-na.
 */
export function buildHostColumns(
  bars: ReadonlyArray<HostColumnBar>,
  timeframe: string | null | undefined,
  wanted: readonly string[],
): Record<string, Array<number | null>> {
  const out: Record<string, Array<number | null>> = {};
  if (wanted.length === 0) return out;
  const n = bars.length;
  if (wanted.includes("aggressor_side")) {
    const col: Array<number | null> = new Array<number | null>(n).fill(null);
    const tickTf = (timeframe ?? "").trim().toUpperCase() === "1T";
    if (tickTf) {
      for (let i = 0; i < n; i++) {
        const raw = bars[i]?.aggressor_side;
        if (raw === 1 || raw === 2) col[i] = raw;
      }
    }
    out.aggressor_side = col;
  }
  for (const name of ["bid", "ask"] as const) {
    if (!wanted.includes(name)) continue;
    const col: Array<number | null> = new Array<number | null>(n).fill(null);
    let last: number | null = null;
    for (let i = 0; i < n; i++) {
      const bar = bars[i];
      if (bar != null && bar[name] !== undefined) {
        const raw = bar[name];
        last = typeof raw === "number" && Number.isFinite(raw) ? raw : null;
      }
      col[i] = last;
    }
    out[name] = col;
  }
  return out;
}
