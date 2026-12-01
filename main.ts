// Breakout Rider — a cbBTC (CBBTC/USDC) trading bot for make.fun's
// "Race a BTC trading bot live for 24 hours" (btc-race-24h-20261201-1800).
//
// Idea, from the kit's RULES.txt and the dev window alone (no prior entry read):
// the dev window is a choppy grind upward (+2.9% close to close, 1-min noise
// ~7 bps, buy-and-hold max drawdown only 1.9%). Fast signals whipsaw badly
// here — every EMA-cross / band system with a lookback under ~60 bars lost
// money in offline testing, because a full round trip costs ~26 bps in fees,
// slippage and price impact and the noise eats it. So this bot is invested
// almost all the time and only steps aside when the trend genuinely breaks:
//
//  1. Buy 100% of cash on the first bar.
//  2. While holding, track the highest close since entry. Sell everything
//     the moment a close falls 1.0% below that peak (a trailing stop). The
//     stop caps the damage on a down window to roughly the stop distance
//     plus one bar of slippage, instead of riding a multi-percent slide.
//  3. While flat, wait for a genuine breakout: re-enter 100% only when a
//     close makes a new 120-bar high. Sitting out chop is what keeps the
//     fee count low (4 trades on the whole dev window).
//
// Long only, one open position, full size, at most one order per reply.
// Orders fill at the NEXT bar's open, so every decision is made on closes
// and every signal is checked against the close just received. Deterministic:
// no clock, no environment, no randomness — the same bars always produce the
// same orders.

import { runBars } from "./vendor/makefun-bars.ts";
import type { BarsState, Batch, OrderInput } from "./vendor/makefun-bars.ts";

const SYMBOL = "CBBTC";

// Trailing-stop distance below the highest close since entry, in bps.
// 100 (1.0%) tested best of the 0.8–2.0% sweep on the dev window: it keeps
// the bot in through the window's ~1% pullbacks and still steps aside on a
// genuine break, for 4 trades and the lowest drawdown of the family.
const TRAIL_BPS = 100;
// Bars of history a close must beat to count as a breakout re-entry.
const BREAKOUT_BARS = 120;
// Stop opening new positions this many scored bars before the window ends:
// a trade entered that late pays a full round trip of fees for a few bars
// of drift, which the dev window shows is a losing trade on average.
const ENTRY_CUTOFF_BARS = 1430;
// Generous slippage bound vs the latest close (dev 1-min moves peaked
// around 50 bps); the modelled 2 bps slippage plus impact sit far inside it,
// so a real exit is never rejected for moving a little too far.
const MAX_SLIPPAGE_BPS = 300;

// Closes seen so far, in USDC, oldest first. Only ratios of closes are used
// for signals, so float precision is more than enough here.
const closes: number[] = [];
// Highest close since the current entry (meaningful only while holding).
let peakClose = 0;
// Scored bars seen (warm-up batches, if any, are skipped and not counted).
let scoredBars = 0;

function priceScaleOf(state: BarsState): number {
  const s = state.symbols.get(SYMBOL);
  return s === undefined ? 8 : s.price_scale;
}

function closeUsd(state: BarsState): number | null {
  const bar = state.latest.get(SYMBOL);
  if (bar === undefined) return null;
  return Number(BigInt(bar.c)) / 10 ** priceScaleOf(state);
}

function onBatch(state: BarsState, _batch: Batch): OrderInput[] {
  if (state.warmingUp) return [];
  const close = closeUsd(state);
  if (close === null) return [];
  scoredBars += 1;

  const position = state.positions.get(SYMBOL);
  const qty = position === undefined ? 0n : BigInt(position.qty);
  const holding = qty > 0n;

  if (holding) {
    if (close > peakClose) peakClose = close;
    const stop = peakClose * (1 - TRAIL_BPS / 10_000);
    closes.push(close);
    if (close < stop) {
      return [
        {
          side: "sell",
          symbol: SYMBOL,
          qty: qty.toString(),
          max_slippage_bps: MAX_SLIPPAGE_BPS,
        },
      ];
    }
    return [];
  }

  // Flat: look for a breakout, but never chase the very last bars.
  const history = closes.length;
  const breakout =
    history >= BREAKOUT_BARS &&
    close >= Math.max(...closes.slice(history - BREAKOUT_BARS));
  const firstBar = scoredBars === 1 && history === 0;
  closes.push(close);

  if ((firstBar || breakout) && scoredBars <= ENTRY_CUTOFF_BARS) {
    const cash = state.cash;
    if (cash > 0n) {
      peakClose = close;
      return [
        {
          side: "buy",
          symbol: SYMBOL,
          notional_quote_units: cash.toString(),
          max_slippage_bps: MAX_SLIPPAGE_BPS,
        },
      ];
    }
  }
  return [];
}

await runBars({ onBatch });
