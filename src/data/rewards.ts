/*
 * The holder program: tenure tiers, bounties, and the public rewards ledger.
 *
 * Rewards come from the founder's own $DEBT and are always paid locked
 * (Streamflow), so a reward can't be sold the day it lands. Change the numbers
 * here; every page reads them from this file.
 *
 * The amounts are PROPOSALS, not final: the founder is still setting them so the
 * pool lasts the whole year.
 */

/**
 * The dedicated rewards wallet, once it exists. Plan: rewards.debtculture.sns,
 * loaded with 12,000,000 $DEBT (one month's pool for each month of a year), and
 * every payout sent from it so anyone can check the ledger on chain. Until
 * `address` is filled in, the site doesn't mention it.
 */
export const REWARDS_WALLET: { name: string; address: string | null } = {
  name: "rewards.debtculture.sns",
  address: null,
};

/** Below this balance a wallet has no tier. Keeps dust wallets out. */
export const MIN_BALANCE = 100_000;

export const REWARD_RULES = {
  /** Days a reward stays fully locked. */
  lockDays: 90,
  /** Days over which it then unlocks, a little each day. */
  releaseDays: 90,
  /** Holders with a 30-day receipt earn this multiple of the base reward. */
  holderMultiplier: 2,
  holderMinDays: 30,
  /**
   * The whole reward pool for a calendar month (Eastern), across all bounties.
   * 1,000,000 is about 0.11% of supply; a full year at the cap is 12,000,000
   * (about 1.3%). When a month's pool is used up, bounties close until the 1st.
   */
  monthlyCap: 1_000_000,
};

export type Tier = {
  id: string;
  name: string;
  line: string;
  /** Holding since before this moment… */
  before?: string;
  /** …or for at least this many days. */
  minDays?: number;
};

/** First match wins, so the oldest classes come first. */
export const TIERS: Tier[] = [
  {
    id: "genesis",
    name: "Genesis",
    line: "Holding since before the bond, November 17, 2024. Here before the chart.",
    before: "2024-11-17T00:00:00Z",
  },
  {
    id: "debtmas",
    name: "Debtmas Class",
    line: "Holding since 2024. Through Debtmas and everything after.",
    before: "2025-01-01T00:00:00Z",
  },
  {
    id: "first-year",
    name: "First Year",
    line: "Holding since before the first anniversary, July 21, 2025.",
    before: "2025-07-21T00:00:00Z",
  },
  { id: "veteran", name: "Veteran", line: "180 days or more without selling.", minDays: 180 },
  { id: "regular", name: "Regular", line: "30 days or more without selling.", minDays: 30 },
  { id: "new-blood", name: "New Blood", line: "Under 30 days. The clock is running.", minDays: 0 },
];

export function daysSince(iso: string, now = new Date()): number {
  return Math.max(0, Math.floor((now.getTime() - new Date(iso).getTime()) / 86_400_000));
}

export function tierFor(holdingSince: string | null, balance: number, now = new Date()): Tier | null {
  if (!holdingSince || balance < MIN_BALANCE) return null;
  const since = new Date(holdingSince).getTime();
  const days = daysSince(holdingSince, now);
  for (const tier of TIERS) {
    if (tier.before && since < new Date(tier.before).getTime()) return tier;
    if (tier.minDays != null && !tier.before && days >= tier.minDays) return tier;
  }
  return null;
}

export function earnsMultiplier(holdingSince: string | null, balance: number, now = new Date()) {
  return (
    holdingSince != null &&
    balance >= MIN_BALANCE &&
    daysSince(holdingSince, now) >= REWARD_RULES.holderMinDays
  );
}

export type Bounty = {
  id: string;
  title: string;
  /** Base reward in $DEBT. Holders with a 30-day receipt earn the multiple. */
  reward: number;
  cadence: string;
  what: string;
  open: boolean;
};

export const BOUNTIES: Bounty[] = [
  {
    id: "meme-of-the-week",
    title: "Meme of the week",
    reward: 50_000,
    cadence: "Weekly · 1 winner",
    what: "Make an original $DEBT meme and post it on X tagging @DebtCulture. Your own art or footage you have the right to use, no other brands' characters. Picked on the Wednesday Space.",
    open: true,
  },
  {
    id: "bring-a-receipt",
    title: "Bring a receipt",
    reward: 25_000,
    cadence: "Weekly · up to 2",
    what: "Find an official claim about debt, money or the economy, and the primary source that checks it. Post both and tag @DebtCulture. The best ones get read on the Space.",
    open: true,
  },
  {
    id: "space-segment",
    title: "Run a Space segment",
    reward: 50_000,
    cadence: "Per show",
    what: "Co-host or run a 10-minute segment on Rankin Files. It's his show, so message @rankin56696 or @DebtCulture with the idea first.",
    open: true,
  },
  {
    id: "arsenal-original",
    title: "Arsenal original",
    reward: 50_000,
    cadence: "Weekly · 1 piece",
    what: "The best original piece of the week accepted into the Arsenal: art or video that's new, on brand and good enough to post. First in line: replacements for the files that borrow other companies' characters.",
    open: true,
  },
];

export type Payout = {
  date: string;
  to: string;
  bounty: string;
  amount: number;
  /** Streamflow link for the lock. */
  lock: string;
};

/** Every reward paid, newest first. Each one links to its lock. Dates as YYYY-MM-DD. */
export const LEDGER: Payout[] = [];

/** The current month in Eastern time, as YYYY-MM. */
export function monthKey(now = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York", year: "numeric", month: "2-digit" }).format(now);
  return parts.slice(0, 7);
}

/** How much of this month's pool is paid and left, from the ledger. */
export function poolStatus(now = new Date()) {
  const key = monthKey(now);
  const paid = LEDGER.filter((p) => p.date.startsWith(key)).reduce((sum, p) => sum + p.amount, 0);
  return { paid, left: Math.max(0, REWARD_RULES.monthlyCap - paid), cap: REWARD_RULES.monthlyCap };
}
