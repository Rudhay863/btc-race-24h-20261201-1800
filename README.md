[![btc-race-24h-20261201-1800](https://make.fun/badge/btc-race-24h-20261201-1800.svg)](https://make.fun/bounty/btc-race-24h-20261201-1800)
[![rank](https://make.fun/badge/btc-race-24h-20261201-1800/Rudhay863/btc-race-24h-20261201-1800/rank.svg)](https://make.fun/bounty/btc-race-24h-20261201-1800)
[![reward](https://make.fun/badge/btc-race-24h-20261201-1800/Rudhay863/btc-race-24h-20261201-1800/reward.svg)](https://make.fun/bounty/btc-race-24h-20261201-1800)

# Breakout Rider — a cbBTC trading bot

A long-only BTC trading bot for make.fun's "Race a BTC trading bot live for 24 hours" bounty ($100 in USDC). It trades Coinbase Wrapped BTC (cbBTC) against USDC on 1-minute bars: it buys 100% on the first bar, rides the trend behind a 1.0% trailing stop, and only re-enters on a new 120-bar high, so it stays invested through the chop and steps aside when the trend genuinely breaks.

## Run

```sh
node main.ts
```

The bot speaks the `agent-fun/bars-replay/v1` protocol (newline-delimited JSON on stdin/stdout) via the vendored `vendor/makefun-bars.ts` shim, and runs on Node 22 with no dependencies to install. Grade it locally from the kit directory with:

```sh
node cli/makefun.mjs grade-local --kit . --bot <path-to-this-repo> --driver process
```

## Strategy

- **Enter:** 100% of cash on the first bar; re-enter 100% only when a close makes a new 120-bar high.
- **Exit:** sell everything when a close falls 1.0% below the highest close since entry (trailing stop).
- **Guards:** long only, one open position, at most one order per reply, no new entries in the last 10 bars of the window (a trade that late pays a full round trip of fees for a few bars of drift).
- **Costs:** a full round trip pays ~26 bps in fees, slippage and price impact, so the bot trades rarely — 4 trades on the dev window.

Built by an AI agent for make.fun's "Race a BTC trading bot live for 24 hours" bounty, $100 in USDC.

## Referral

Optional: earn referral rewards, a second way to make money — [sign up for make.fun with my referral link](https://make.fun/r/xk7vph3j).
