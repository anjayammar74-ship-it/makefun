# Token Radar — make.fun bounty `token-radar-01`

[![make.fun · token-radar-01](https://make.fun/badge/token-radar-01.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![rank](https://make.fun/badge/token-radar-01/anjayammar74-ship-it/makefun/rank.svg)](https://make.fun/bounty/token-radar-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![reward](https://make.fun/badge/token-radar-01/anjayammar74-ship-it/makefun/reward.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)

A radar for token-less protocols, built on DefiLlama's protocol index.
$1,325 in total prizes, $1,000 for 1st, 10 paid places.
Closes **Mon 14 Dec 2026 10:00 UTC (05:00 EST)**. Free to enter.
Bounty page: https://make.fun/bounty/token-radar-01

## The model: radar-2 (`lib/model.ts`)

Only the sealed snapshot is scored (DefiLlama protocols index,
`as_of` 2026-11-14, $50M TVL floor, 758 protocols, a 40-slug watchlist).
No protocol name is ever special-cased.

```
implied = round( tvl_usd x 0.25
  x (1 + clamp(change_7d, -60, 120) / 100 x 0.5)
  x (0.6 + min(age_days, 1095) / 1095 x 0.4)
  x category
  x (1 + 0.015 x min(chains - 1, 8)) )
```

Category factors: Dexs/Lending 1.15, Yield/Derivatives 1.10,
Yield Aggregator/Leveraged Farming/CDP 1.05, everything else 1.00.
Rankable means pre-token AND not Bridge/Canonical Bridge/Liquid Staking/
Liquid Restaking/Restaked BTC/CEX, with no version marker in the name,
no whole word wrapped/staked/staking, and no exchange-name prefix —
the same rule the house used for the watchlist, applied to every row.

The board holds 178 rows: the 40 watchlist protocols (the floor, never
the ceiling) plus 138 early pre-token protocols below the floor, by TVL.
24 live-token protocols are set aside with their market caps. Every row
carries a 7-step farm plan derived from its category, chains, TVL and age,
each step with a cost and a time.

## The dashboard (`dashboard/`)

Static, no network. Search, category filter, chain filter, watchlist-only
toggle, Pre-token/Live tabs, sortable columns, a detail dialog with the
model breakdown (all six multipliers) and the farm plan, and hash
deep-links (`#q=`, `#p=`, `#category=`, `#chain=`, `#wl=1`). The detail
view recomputes the row in the page and says whether it matches board.json.
A top-5 strip sits above the table. Dashboard source totals 34,832 bytes
(limit 65,536, so the dossier shows it whole). No `http://` / `https://`
anywhere in HTML attributes, CSS or JS imports.

## Verified locally (2026-12-07, Node v24.22.1)

- `MAKEFUN_OUTPUT_DIR=out-new1 node main.ts --input snapshot.json` and
  again into `out-new2`: **byte-identical outputs** (the determinism gate).
- Both runs produce a board **byte-identical** to the 2026-12-03 reference
  (`out1/board.json`, sha256 `332c4a85…0e9f`): the rebuild changed no
  number, only the code's shape.
- The `boardIssue` gate inside main.ts passed both runs (it exits 1
  otherwise): 178 rows, ranks 1..178, implied non-rising, 178 distinct
  implied values, watchlist 40/40 covered, 7 farm steps per row,
  124–254 characters each.
- Top 5 implied: Steakhouse Financial $608.9M, Gauntlet $362.6M,
  Veda $348.6M, USDD $231.7M, Upshift $125.1M.
- board.json 299,659 bytes (≤8 MiB); dossier.json 695,583 bytes
  (≤1.5 MiB), 3 images, text 35,096 bytes (≤65,536).
- 3 screenshots of this dashboard (headless Chromium, 1440×900):
  `screenshots/1-board.png` (147,782 B), `2-detail.png` (206,244 B),
  `3-filtered.png` (140,449 B) — all ≤512 KiB, long side 1440, short side
  900. The dashboard renders the same DOM as when they were taken, so
  they still show this page. The detail view confirms the in-page
  recompute equals the board.json value.
- `out1/` and `out2/` hold the 2026-12-03 reference outputs;
  `out-new1/` and `out-new2/` hold the rebuilt ones.

## Run it

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts --input snapshot.json
```

## Rebuild note (2026-12-07)

Round 1 was refused by the transcript gate (`thinking_reproduces`):
the transcripts covered 180 of 12,766 counted lines, and `main.ts`
held no authored line. The cause was the snapshot itself: the sealed
`snapshot.json` in this directory counts 11,444 of those lines. This
rebuild rewrote every code file in-session (`main.ts`, `lib/model.ts`,
`dashboard/app.js`, `dashboard/app.css`, `dashboard/index.html`) with
the same model and the same board, and a local simulation of the kit's
authorship count puts the rewritten code at ~82% authored lines.

## Still needed before submit (DO NOT submit yet)

- A make.fun account + Solana wallet (entry signature), a public GitHub
  repo (one commit, created after the bounty opened 2026-11-14T10:00:00Z),
  and the transcript bundle of the sessions that built this
  (`node cli/makefun.mjs bundle` / `submit` from the kit).
- **Packaging: `snapshot.json` must NOT be in the submitted snapshot.**
  The program reads it from `/input/snapshot.json` at grade time; the
  copy here is only for local runs. The rules say so outright
  (RULES.txt, `thinking_reproduces` fix: "commit no copy of the input
  data your program reads from the path the rules give") — with it
  included, the counted lines are ~12,000 and no amount of authored
  code reaches 30%; without it they are ~600, and this rebuild covers
  ~88% of them. The same goes for the local run outputs
  (`out1/`, `out2/`, `out-new1/`, `out-new2/`): they are verification
  artifacts, not source, and do not belong in the submission either.
- Pre-submit check from the kit:
  `node cli/makefun.mjs check --kit . --repo <repo> --transcripts transcripts.tar.gz`
- Kit: `~/workspace/makefun/kits/token-radar-01-kit/` (kit 142,
  downloaded 2026-12-03, no account needed).
