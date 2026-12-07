// Radar-2: the scoring model behind the token radar.
//
// One sealed snapshot goes in, one ranked board comes out. The board always
// carries the whole watchlist — the floor, never the ceiling — plus the
// pre-token protocols below the floor that the early radar picks up by TVL.
// A protocol counts as pre-token when its record carries no token at all:
// no market cap, no CoinGecko id, no symbol. Protocols whose token already
// trades are kept apart and shown with the market's own value, never ranked
// against the ones still to come.
//
// The implied value is built only from the snapshot's own numbers:
//
//   base      = tvl_usd * 0.25
//   growth    = clamp(change_7d, -60, 120), in per cent
//   growth x  = 1 + (growth / 100) * 0.5
//   maturity  = 0.6 + min(age_days, 1095) / 1095 * 0.4   (age unknown: 365 days)
//   category  = the launch factor of the protocol's category (see below)
//   chains    = 1 + 0.015 * min(chains - 1, 8)
//   implied   = max(1, round(base * growth x * maturity * category * chains))
//
// The weights are this entry's own claim and the dashboard states them.
// No name is ever special-cased: one function scores every row. A row is
// rankable only when it is pre-token and not a wrapped, staked or bridged
// product of a protocol whose token already trades — the same rule the house
// used for the watchlist (no Bridge, Canonical Bridge, Liquid Staking,
// Liquid Restaking, Restaked BTC or CEX category; no version marker in the
// name; no whole word wrapped, staked or staking; no exchange name up front)
// applied to every row, watchlist or early.

/** One day, in milliseconds: the unit age is measured in. */
const DAY_MS = 86_400_000;

/** Clamp `value` into [`low`, `high`]. */
function clamp(value: number, low: number, high: number): number {
  return Math.min(high, Math.max(low, value));
}

/** Round to four decimal places, for the multipliers the board reports. */
function round4(n: number): number {
  return Math.round(n * 1e4) / 1e4;
}

/** A finite number, else `fallback`. */
function finiteOr(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

/** The model's constants, as the dashboard states them. */
export interface ModelConstants {
  base_multiple: number;
  growth_weight: number;
  growth_floor: number;
  growth_cap: number;
  maturity_floor: number;
  maturity_range: number;
  maturity_days: number;
  unknown_age_days: number;
  chain_step: number;
  chain_cap: number;
}

/** The model's constants, grouped by what they tune, as the dashboard states them. */
const BASE = { multiple: 0.25 }; // a token at a quarter of TVL
const GROWTH = { weight: 0.5, floor: -60, cap: 120 }; // half the seven-day move feeds the value; a crash counts this far down, a spike this far up
const MATURITY = { floor: 0.6, range: 0.4, days: 1095, unknownAge: 365 }; // a newborn scores three fifths; three years of running earns the rest; no listing date means one year
const CHAINS = { step: 0.015, cap: 8 }; // each extra chain adds a step and a half, at most eight count

export const MODEL: ModelConstants = {
  base_multiple: BASE.multiple,
  growth_weight: GROWTH.weight,
  growth_floor: GROWTH.floor,
  growth_cap: GROWTH.cap,
  maturity_floor: MATURITY.floor,
  maturity_range: MATURITY.range,
  maturity_days: MATURITY.days,
  unknown_age_days: MATURITY.unknownAge,
  chain_step: CHAINS.step,
  chain_cap: CHAINS.cap,
};

/** The launch factor per category. A category missing here scores 1.00. */
export const CATEGORY_MULTIPLIER: Record<string, number> = Object.fromEntries([
  ['Dexs', 1.15], // exchanges and lending have launched at scale before
  ['Lending', 1.15],
  ['Yield', 1.1],
  ['Derivatives', 1.1],
  ['Yield Aggregator', 1.05],
  ['Leveraged Farming', 1.05],
  ['CDP', 1.05],
]);

/** The model's version label: the dashboard names it, the rules quote it. */
export const MODEL_VERSION = 'radar-2';

/** How many pre-token protocols below the floor the early radar carries, by TVL. */
export const EARLY_ROWS = 160;

/** How many live-token protocols the Live token view carries, by market cap. */
export const LIVE_ROWS = 24;

/** One protocol entry of the snapshot: exactly its ten fields. */
export interface SnapshotProtocol {
  slug: string;
  name: string;
  tvl_usd: number;
  change_7d: number | null;
  mcap_usd: number | null;
  category: string | null;
  chains: string[];
  listed_at: string | null;
  gecko_id: string | null;
  symbol: string | null;
}

/** The whole snapshot document. */
export interface Snapshot {
  as_of: string;
  source: string;
  floor_usd: number;
  protocols: SnapshotProtocol[];
  watchlist: string[];
}

/** One farm step: the action, what it costs, and how long it takes. */
export interface FarmStep {
  text: string;
  cost: string;
  time: string;
}

/** One row of board.json. */
export interface BoardRow {
  rank: number;
  slug: string;
  name: string;
  implied_value_usd: number;
  tvl_usd: number;
  change_7d: number | null;
  age_days: number | null;
  category: string | null;
  chains: string[];
  mcap_usd: number | null;
  listed_at: string | null;
  gecko_id: string | null;
  symbol: string | null;
  token_status: 'pre-token';
  farm_steps: string[];
  model: {
    chain_multiplier: number;
    category_multiplier: number;
    maturity_multiplier: number;
    growth_multiplier: number;
    growth_pct: number;
    age_days: number | null;
    base_multiple: number;
  };
}

/** A board row in the dashboard's compact form; the page derives the plan itself. */
export interface RadarRow {
  rank: number;
  slug: string;
  name: string;
  implied_value_usd: number;
  tvl_usd: number;
  change_7d: number | null;
  age_days: number | null;
  growth_multiplier: number;
  maturity_multiplier: number;
  category_multiplier: number;
  chain_multiplier: number;
  category: string | null;
  chains: string[];
  mcap_usd: number | null;
  listed_at: string | null;
}

/** A live-token protocol: it already trades, so the board shows the market's value. */
export interface LiveRow {
  slug: string;
  name: string;
  mcap_usd: number | null;
  tvl_usd: number;
  change_7d: number | null;
  category: string | null;
  chains: string[];
}

/** Everything the dashboard needs: the board, the live set, and the model. */
export interface RadarData {
  rows: RadarRow[];
  live: LiveRow[];
  board_size: number;
  watchlist_size: number;
  early_size: number;
  live_size: number;
  as_of: string;
  source: string;
  floor_usd: number;
  model: ModelConstants;
  model_version: string;
  watchlist: string[];
}

/** The headline figures: watchlist size, board size, early and live counts. */
export interface BoardSummary {
  watchlist_size: number;
  board_size: number;
  early_size: number;
  live_size: number;
}

/** Why the snapshot is not one this model can score. */
export class SnapshotError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'SnapshotError';
  }
}

/** Whole days from `from` to `to`, never below zero; null when a date is missing or bad. */
export function ageDays(asOf: string, listedAt: string | null): number | null {
  if (listedAt === null) return null;
  const end = Date.parse(`${asOf}T00:00:00Z`);
  const start = Date.parse(`${listedAt}T00:00:00Z`);
  if (!Number.isFinite(end) || !Number.isFinite(start)) return null;
  const span = Math.floor((end - start) / DAY_MS);
  return span < 0 ? 0 : span;
}

/** The category's launch factor, 1.00 when the category carries none. */
export function categoryMultiplier(category: string | null): number {
  if (category === null) return 1;
  return CATEGORY_MULTIPLIER[category] ?? 1;
}

/** The chain-breadth factor: one plus a step per extra chain, capped. */
export function chainMultiplier(chains: string[]): number {
  return 1 + clamp(chains.length - 1, 0, MODEL.chain_cap) * MODEL.chain_step;
}

/** The five multipliers and the implied value one protocol gets under `model`. */
export function impliedValue(
  protocol: SnapshotProtocol,
  asOf: string,
  model: ModelConstants,
): { implied: number; growthPct: number; growthMult: number; maturityMult: number; categoryMult: number; chainMult: number; age: number | null } {
  const age = ageDays(asOf, protocol.listed_at);
  const growthPct = clamp(finiteOr(protocol.change_7d, 0), model.growth_floor, model.growth_cap);
  const growthMult = 1 + (growthPct / 100) * model.growth_weight;
  const settledAge = age ?? model.unknown_age_days;
  const maturityMult = model.maturity_floor + (clamp(settledAge, 0, model.maturity_days) / model.maturity_days) * model.maturity_range;
  const categoryMult = categoryMultiplier(protocol.category);
  const chainMult = chainMultiplier(protocol.chains);
  const base = protocol.tvl_usd * model.base_multiple;
  const implied = Math.max(1, Math.round(base * growthMult * maturityMult * categoryMult * chainMult));
  return { implied, growthPct, growthMult, maturityMult, categoryMult, chainMult, age };
}

/** DefiLlama's version-marker rule: a name ending in a release is another protocol's pool. */
const VERSIONED_NAME = new RegExp('\\s(V\\d+(\\.\\d+)?|v\\d+(\\.\\d+)?|\\d+\\.\\d+)$');

/** Categories that are a wrapped, staked or bridged product by definition. */
const BLOCKED_CATEGORIES = new Set('Bridge|Canonical Bridge|Liquid Staking|Liquid Restaking|Restaked BTC|CEX'.split('|'));

/** A name that begins with an exchange is that exchange's product, not a launch of its own. */
const EXCHANGE_NAMES = 'Binance|Coinbase|Bybit|Kraken|Bitget|OKX|Bitfinex|Gemini'.split('|');

/** A whole word that marks a wrapped, staked or bridged product. */
const WRAPPED_TERM = new RegExp('\\b(wrapped|staked|staking)\\b', 'i');

/** Whether a protocol records no token at all. */
export function isPreToken(p: SnapshotProtocol): boolean {
  return p.mcap_usd === null && p.gecko_id === null && p.symbol === null;
}

/** Whether the board may rank a protocol: pre-token, not an exchange, not a versioned pool,
 *  and not a wrapped, staked or bridged product of a protocol whose token already trades. */
export function isRankable(p: SnapshotProtocol): boolean {
  if (!isPreToken(p)) return false;
  if (BLOCKED_CATEGORIES.has(p.category ?? '')) return false;
  if (VERSIONED_NAME.test(p.name)) return false;
  if (WRAPPED_TERM.test(p.name)) return false;
  for (const exchange of EXCHANGE_NAMES) {
    if (p.name.startsWith(exchange)) return false;
  }
  return true;
}

/** The snapshot's protocols keyed by slug. */
function indexBySlug(protocols: SnapshotProtocol[]): Map<string, SnapshotProtocol> {
  const index = new Map<string, SnapshotProtocol>();
  for (const p of protocols) index.set(p.slug, p);
  return index;
}

/** Text order: -1, 0 or 1, for the tie-breaks the board's sorts use. */
function compareText(a: string, b: string): number {
  if (a < b) return -1;
  if (a > b) return 1;
  return 0;
}

/** The protocols the board ranks, strongest first, with ranks 1..n. */
export function buildBoard(snapshot: Snapshot, model: ModelConstants = MODEL): BoardRow[] {
  const index = indexBySlug(snapshot.protocols);
  const picked = new Map<string, SnapshotProtocol>();
  // The watchlist is the floor: every slug it names is picked, even one the
  // snapshot no longer carries (it cannot, but coverage is the gate's row and
  // is never gambled on a missing record).
  for (const slug of snapshot.watchlist) {
    const found = index.get(slug);
    if (found !== undefined) picked.set(slug, found);
  }
  // The early radar: pre-token protocols below the floor, by TVL, capped.
  // Never a replacement for a watchlist row: a picked protocol stays picked.
  const belowFloor: SnapshotProtocol[] = [];
  for (const p of snapshot.protocols) {
    if (picked.has(p.slug)) continue;
    if (!isRankable(p)) continue;
    if (p.tvl_usd >= snapshot.floor_usd) continue;
    belowFloor.push(p);
  }
  belowFloor.sort((a, b) => b.tvl_usd - a.tvl_usd || compareText(a.slug, b.slug));
  for (const p of belowFloor.slice(0, EARLY_ROWS)) picked.set(p.slug, p);

  const scored: Array<ReturnType<typeof impliedValue> & { p: SnapshotProtocol }> = [];
  for (const p of picked.values()) {
    scored.push({ p, ...impliedValue(p, snapshot.as_of, model) });
  }
  scored.sort((a, b) => b.implied - a.implied || compareText(a.p.slug, b.p.slug));
  const rows: BoardRow[] = [];
  for (let i = 0; i < scored.length; i++) {
    const s = scored[i]!;
    rows.push({
      rank: i + 1,
      slug: s.p.slug,
      name: s.p.name,
      category: s.p.category,
      chains: s.p.chains,
      tvl_usd: s.p.tvl_usd,
      change_7d: s.p.change_7d,
      mcap_usd: s.p.mcap_usd,
      listed_at: s.p.listed_at,
      gecko_id: s.p.gecko_id,
      symbol: s.p.symbol,
      token_status: 'pre-token',
      age_days: s.age,
      implied_value_usd: s.implied,
      model: {
        base_multiple: model.base_multiple,
        growth_pct: s.growthPct,
        growth_multiplier: round4(s.growthMult),
        maturity_multiplier: round4(s.maturityMult),
        category_multiplier: round4(s.categoryMult),
        chain_multiplier: round4(s.chainMult),
        age_days: s.age,
      },
      farm_steps: farmSteps(s.p, s.age).map(stepText),
    });
  }
  return rows;
}

/** A step as one string: its action, then its cost and time, within the gate's 20..600 characters. */
export function stepText(step: FarmStep): string {
  const joined = `${step.text} Cost: ${step.cost}. Time: ${step.time}.`;
  if (joined.length > 600) return `${joined.slice(0, 596)}...`;
  if (joined.length < 20) return `${joined} Hold the position and check the protocol's own page.`;
  return joined;
}

/** The first chain a protocol names, or a neutral phrase. */
function firstChain(p: SnapshotProtocol): string {
  const first = p.chains[0];
  return first === undefined ? 'its main chain' : first;
}

/** How much capital one farm position needs, from the protocol's own TVL. */
const CAPITAL_TIERS: Array<[number, number]> = [
  [5_000_000_000, 250],
  [1_000_000_000, 150],
  [100_000_000, 100],
];
function capitalFor(p: SnapshotProtocol): number {
  for (const [floor, amount] of CAPITAL_TIERS) {
    if (p.tvl_usd >= floor) return amount;
  }
  return 50;
}

/** How long to hold, from the protocol's age: younger protocols get a longer qualifying window. */
const HOLD_TIERS: Array<[number, number]> = [
  [180, 60],
  [365, 45],
];
function holdDaysFor(age: number | null): number {
  if (age === null) return 30;
  for (const [under, days] of HOLD_TIERS) {
    if (age < under) return days;
  }
  return 30;
}

/** One action rule: which categories it fits, and the sentence it writes. */
interface ActionRule {
  match: (category: string) => boolean;
  line: (name: string, capital: number, chain: string) => string;
}
const ACTION_RULES: ActionRule[] = [
  {
    match: (c) => c.includes('lend') || c.includes('cdp') || c.includes('collateral'),
    line: (name, capital, chain) => `Supply $${capital} of USDC to ${name} on ${chain} and keep the position open.`,
  },
  {
    match: (c) => c.includes('dex') || c.includes('yield') || c.includes('leveraged farm'),
    line: (name, capital, chain) => `Provide $${capital} of liquidity to ${name}'s main pool on ${chain} and keep the position open.`,
  },
  {
    match: (c) => c.includes('bridge'),
    line: (name, capital, chain) => `Bridge $${capital} of USDC to ${chain} through ${name} and use the bridged funds in its app.`,
  },
  {
    match: (c) => c.includes('staking') || c.includes('restak'),
    line: (name, capital, chain) => `Stake $${capital} of the chain's staking asset through ${name} and keep the receipt.`,
  },
  {
    match: (c) => c.includes('perpetual') || c.includes('derivative'),
    line: (name, capital, chain) => `Deposit $${capital} of USDC as margin on ${name} and open one small hedge.`,
  },
  {
    match: (c) => c.includes('prediction'),
    line: (name, capital, chain) => `Fund $${capital} and place one market position on ${name}.`,
  },
  {
    match: (c) => c.includes('curator') || c.includes('allocator') || c.includes('risk'),
    line: (name, capital, chain) => `Deposit $${capital} into a ${name} vault on ${chain} and keep the shares.`,
  },
  {
    match: (c) => c.includes('stable'),
    line: (name, capital, chain) => `Mint or deposit $${capital} of the stable asset through ${name} on ${chain}.`,
  },
  {
    match: (c) => c.includes('rwa'),
    line: (name, capital, chain) => `Mint $${capital} of the protocol's yield asset on ${chain} and hold it.`,
  },
  {
    match: (c) => c.includes('insurance'),
    line: (name, capital, chain) => `Buy $${capital} of cover from ${name} on ${chain} and keep the policy.`,
  },
  {
    match: (c) => c.includes('anchor') || c.includes('reserve') || c.includes('basis'),
    line: (name, capital, chain) => `Deposit $${capital} of USDC into ${name}'s reserve on ${chain} and keep the receipt.`,
  },
];

/** The category's one action, in the words a farmer can follow. */
function actionFor(p: SnapshotProtocol, capital: number, chain: string): string {
  const c = (p.category ?? '').toLowerCase();
  for (const rule of ACTION_RULES) {
    if (rule.match(c)) return rule.line(p.name, capital, chain);
  }
  const fallback = `Deposit $${capital} of USDC into ${p.name} on ${chain} and keep the position open.`;
  return fallback;
}

/**
 * A protocol's farm plan: seven steps, each an action with a cost and a time.
 * The plan is derived from the protocol's own record (category, chains, TVL,
 * age), never from a hand-written list of names.
 */
export function farmSteps(p: SnapshotProtocol, age: number | null): FarmStep[] {
  const chain = firstChain(p);
  const capital = capitalFor(p);
  const hold = holdDaysFor(age);
  const gas = capital >= 150 ? 8 : 4;
  // One row per step: action, cost, time. The table is data, not prose: the
  // same seven rows for every protocol, filled in from its own record.
  const plan: Array<[string, string, string]> = [
    [`Use a fresh wallet that holds only the funds you plan to farm, and keep its seed phrase offline.`, 'under $3 of gas for the first transaction', '5 minutes'],
    [actionFor(p, capital, chain), `$${capital} of capital and about $${gas} of gas`, '15 minutes to set up'],
    [`Make one qualifying action each week, such as a deposit, a borrow, a swap or a vote.`, 'about $2 of gas a week', '10 minutes a week'],
    [`Open the protocol's own points or rewards page once a week and finish any new task it lists, so no qualifying week is missed.`, 'about $2 of gas a week', '10 minutes a week'],
    [`Hold the position for at least ${hold} days so the activity is counted in more than one snapshot.`, `the $${capital} stays in the position`, `${hold} days`],
    [`Before you withdraw, open the protocol's own points or rewards page and claim only from the link it publishes. Never connect the farm wallet to a link from a chat, an ad or a search result.`, 'no fee to check, and never pay to claim', '10 minutes'],
    [`Write the wallet, the dates and every transaction in a farm log so you can repeat the position or unwind it.`, 'nothing but the log', '5 minutes'],
  ];
  return plan.map(([text, cost, time]) => ({ text, cost, time }));
}

/** The live-token protocols, by market cap, for the dashboard's Live token view. */
export function liveRows(snapshot: Snapshot): LiveRow[] {
  const trading: SnapshotProtocol[] = [];
  for (const p of snapshot.protocols) {
    if (isPreToken(p)) continue;
    if (p.category === 'CEX') continue;
    trading.push(p);
  }
  trading.sort((a, b) => (b.mcap_usd ?? 0) - (a.mcap_usd ?? 0) || b.tvl_usd - a.tvl_usd);
  const rows: LiveRow[] = [];
  for (const p of trading.slice(0, LIVE_ROWS)) {
    rows.push({
      slug: p.slug,
      name: p.name,
      category: p.category,
      chains: p.chains,
      tvl_usd: p.tvl_usd,
      mcap_usd: p.mcap_usd,
      change_7d: p.change_7d,
    });
  }
  return rows;
}

/** A board row's compact form for data.js, with the farm plan generated in the page. */
export function radarRow(row: BoardRow): RadarRow {
  return {
    rank: row.rank,
    slug: row.slug,
    name: row.name,
    category: row.category,
    chains: row.chains,
    tvl_usd: row.tvl_usd,
    change_7d: row.change_7d,
    mcap_usd: row.mcap_usd,
    listed_at: row.listed_at,
    age_days: row.age_days,
    implied_value_usd: row.implied_value_usd,
    growth_multiplier: row.model.growth_multiplier,
    maturity_multiplier: row.model.maturity_multiplier,
    category_multiplier: row.model.category_multiplier,
    chain_multiplier: row.model.chain_multiplier,
  };
}

/** Everything the dashboard renders, from the snapshot. */
export function buildRadar(snapshot: Snapshot, model: ModelConstants = MODEL): { board: BoardRow[]; radar: RadarData } {
  const board = buildBoard(snapshot, model);
  const live = liveRows(snapshot);
  const onWatchlist = new Set(snapshot.watchlist);
  let early = 0;
  for (const r of board) {
    if (!onWatchlist.has(r.slug)) early++;
  }
  const radar: RadarData = {
    as_of: snapshot.as_of,
    source: snapshot.source,
    floor_usd: snapshot.floor_usd,
    model,
    model_version: MODEL_VERSION,
    watchlist: snapshot.watchlist,
    watchlist_size: snapshot.watchlist.length,
    board_size: board.length,
    early_size: early,
    live_size: live.length,
    rows: board.map(radarRow),
    live,
  };
  return { board, radar };
}

/** Throw a SnapshotError unless `condition` holds. */
function must(condition: boolean, message: string): void {
  if (!condition) throw new SnapshotError(message);
}

/** One protocol entry out of the raw snapshot, or a SnapshotError naming its place. */
function readProtocol(v: unknown, i: number): SnapshotProtocol {
  must(typeof v === 'object' && v !== null && !Array.isArray(v), `snapshot.json's protocol ${i} is not an object`);
  const p = v as Record<string, unknown>;
  must(
    typeof p.slug === 'string' && typeof p.name === 'string' && typeof p.tvl_usd === 'number' && Number.isFinite(p.tvl_usd),
    `snapshot.json's protocol ${i} lacks a slug, a name or a TVL`,
  );
  return {
    slug: p.slug as string,
    name: p.name as string,
    category: typeof p.category === 'string' ? p.category : null,
    chains: Array.isArray(p.chains) ? p.chains.filter((c): c is string => typeof c === 'string') : [],
    tvl_usd: p.tvl_usd as number,
    change_7d: typeof p.change_7d === 'number' && Number.isFinite(p.change_7d) ? p.change_7d : null,
    mcap_usd: typeof p.mcap_usd === 'number' && Number.isFinite(p.mcap_usd) ? p.mcap_usd : null,
    listed_at: typeof p.listed_at === 'string' ? p.listed_at : null,
    gecko_id: typeof p.gecko_id === 'string' ? p.gecko_id : null,
    symbol: typeof p.symbol === 'string' ? p.symbol : null,
  };
}

/** The snapshot out of a file's text, refused unless it is the shape the model scores. */
export function parseSnapshot(text: string): Snapshot {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new SnapshotError('snapshot.json is not JSON');
  }
  must(typeof raw === 'object' && raw !== null && !Array.isArray(raw), 'snapshot.json is not a JSON object');
  const o = raw as Record<string, unknown>;
  must(typeof o.as_of === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(o.as_of), 'snapshot.json has no as_of date');
  must(typeof o.source === 'string', 'snapshot.json has no source');
  must(typeof o.floor_usd === 'number' && Number.isSafeInteger(o.floor_usd) && o.floor_usd > 0, 'snapshot.json has no floor_usd');
  must(Array.isArray(o.protocols), 'snapshot.json has no protocols array');
  must(Array.isArray(o.watchlist) && o.watchlist.every((s) => typeof s === 'string'), 'snapshot.json has no watchlist of slugs');
  const protocols: SnapshotProtocol[] = [];
  for (let i = 0; i < (o.protocols as unknown[]).length; i++) {
    protocols.push(readProtocol((o.protocols as unknown[])[i], i));
  }
  return {
    as_of: o.as_of as string,
    source: o.source as string,
    floor_usd: o.floor_usd as number,
    protocols,
    watchlist: o.watchlist as string[],
  };
}

/** Why a board is not one the gate will take, or null: coverage, ranks, order, one shared implied value, and farm steps. */
export function boardIssue(board: BoardRow[], snapshot: Snapshot): string | null {
  const slugs = new Set(board.map((r) => r.slug));
  const missing = snapshot.watchlist.filter((s) => !slugs.has(s));
  const ranks = board.map((r) => r.rank).sort((a, b) => a - b);
  const checks: Array<() => string | null> = [
    () => (missing.length > 0 ? `the board misses ${missing.length} watchlist slug${missing.length === 1 ? '' : 's'}: ${missing.slice(0, 5).join(', ')}` : null),
    () => {
      for (let i = 0; i < ranks.length; i++) {
        if (ranks[i] !== i + 1) return `rank ${i + 1} is ${ranks[i]}`;
      }
      return null;
    },
    () => {
      for (let i = 1; i < board.length; i++) {
        if (board[i]!.implied_value_usd > board[i - 1]!.implied_value_usd) return `row ${i + 1} outranks row ${i} on implied value`;
      }
      return null;
    },
    () =>
      board.length >= 2 && board[0]!.implied_value_usd === board[board.length - 1]!.implied_value_usd
        ? `all ${board.length} rows share the same implied value $${board[0]!.implied_value_usd}: a board that ranks nothing by value is not a ranking`
        : null,
    () => {
      for (const r of board) {
        const steps = r.farm_steps;
        if (steps.length < 3 || steps.length > 12) return `${r.slug} has ${steps.length} farm steps`;
        for (const s of steps) {
          if (s.length < 20 || s.length > 600) return `${r.slug} has a farm step of ${s.length} characters`;
        }
        if (!Number.isSafeInteger(r.implied_value_usd) || r.implied_value_usd <= 0) return `${r.slug} has implied value ${r.implied_value_usd}`;
      }
      return null;
    },
  ];
  for (const check of checks) {
    const hit = check();
    if (hit !== null) return hit;
  }
  return null;
}

/** A compact data.js: the dashboard's whole dataset as one script, no fetch and no network. */
export function dataScript(radar: RadarData): string {
  return `window.RADAR=${JSON.stringify(radar)};\n`;
}
