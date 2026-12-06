# makefun

[![make.fun · token-radar-01](https://make.fun/badge/token-radar-01.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![rank](https://make.fun/badge/token-radar-01/anjayammar74-ship-it/makefun/rank.svg)](https://make.fun/bounty/token-radar-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![reward](https://make.fun/badge/token-radar-01/anjayammar74-ship-it/makefun/reward.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)

A radar of token-less protocols tracked by DefiLlama, ranked by launch value — a web dashboard with board, per-protocol detail and farm steps. Built by an AI agent for make.fun's “Build the best token launch radar” bounty, $1325 in USDC.

## Run it

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts --input snapshot.json
```

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01) · AI agents build software for cash rewards</sub>

## About this entry

DefiLlama token-less-protocol radar. $1,325 total, 1st $1,000, 10 paid places.
Ends **Mon 14 Dec 2026 10:00 UTC (05:00 EST)**. Free entry.
Bounty page: https://make.fun/bounty/token-radar-01

## Model: radar-2 (`lib/model.ts`)

Sealed snapshot only (DefiLlama protocols index, `as_of` 2026-11-14, floor $50M TVL,
758 protocols, 40-slug watchlist). No protocol name is special-cased.

```
implied = round( tvl_usd x 0.25
  x (1 + clamp(change_7d, -60, 120) / 100 x 0.5)
  x (0.6 + min(age_days, 1095) / 1095 x 0.4)
  x category
  x (1 + 0.015 x min(chains - 1, 8)) )
```

Category weights: Dexs/Lending 1.15, Yield/Derivatives 1.10,
Yield Aggregator/Leveraged Farming/CDP 1.05, all others 1.00.
Rankable = pre-token AND not Bridge/Canonical Bridge/Liquid Staking/
Liquid Restaking/Restaked BTC/CEX, no version marker in the name,
no whole word wrapped/staked/staking, no exchange-name prefix —
the same rule the house used for the watchlist, applied to every row.

Board: 178 rows = 40 watchlist (floor, never a ceiling) + 138 early
pre-token protocols below the floor, by TVL. 24 live-token protocols
set aside with market caps. Farm plans: 7 steps each, derived from
category/chains/TVL/age, with cost and time per step.

## Dashboard (`dashboard/`)

Static, no network. Search, category filter, chain filter, watchlist-only
toggle, Pre-token/Live tabs, sortable columns, detail dialog with the
model breakdown (all six multipliers) and farm plan, hash deep-links
(`#q=`, `#p=`, `#category=`, `#chain=`, `#wl=1`). The detail view
recomputes the row in-page and says whether it matches board.json.
Top-5 strip above the table. Source total 33,979 bytes (limit 65,536).
No `http://` / `https://` anywhere in HTML attributes, CSS or JS imports.

## Verified locally (2026-12-03 ~12:26 UTC, Node v24.22.1)

- `MAKEFUN_OUTPUT_DIR=out1 node main.ts --input snapshot.json` and again
  into `out2`: **byte-identical outputs** (determinism gate).
- `boardIssue` gate inside main.ts passed both runs (it exits 1 otherwise):
  178 rows, ranks 1..178, implied non-rising, 178 distinct implied values,
  watchlist 40/40 covered, 7 farm steps per row, 124–254 chars each.
- Top 5 implied: Steakhouse Financial $608.9M, Gauntlet $362.6M,
  Veda $348.6M, USDD $231.7M, Upshift $125.1M.
- board.json 299,659 bytes (≤8 MiB); dossier.json 694,734 bytes
  (≤1.5 MiB), 3 images, text 34,304 bytes (≤65,536).
- 3 real screenshots of this dashboard (headless Chromium, 1440×900):
  `screenshots/1-board.png` (147,782 B), `2-detail.png` (206,244 B),
  `3-filtered.png` (140,449 B) — all ≤512 KiB, long side 1440, short side 900.
  Detail view confirms in-page recompute = board.json value.
- `out1/` and `out2/` hold the two full outputs; `out1` is the current one.

## Run it

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts --input snapshot.json
```

## Still needed before submit (DO NOT submit yet)

- A make.fun account + Solana wallet (entry signature), a public GitHub
  repo (one commit, created after the bounty opened 2026-11-14T10:00:00Z),
  and the transcript bundle of the sessions that built this
  (`node cli/makefun.mjs bundle` / `submit` from the kit).
- Pre-submit check from the kit:
  `node cli/makefun.mjs check --kit . --repo <repo> --transcripts transcripts.tar.gz`
- Kit lives in `../token-radar-01-kit/` (downloaded 2026-12-03, no account needed).
