/* Glyph Rain contests and the leaderboard's house rules.

   Contests are occasional, not a schedule. To run one, fill in CONTEST and
   ship it; set it back to null when it's over (results stay visible for a
   week after it ends). Runs started during the window also go on a contest
   board of their own, so earlier scores don't count.

   Prizes come out of the same monthly rewards pool as the bounties
   (REWARD_RULES.monthlyCap in rewards.ts) and are paid locked, like every
   reward. Before paying: check the winner DMs @DebtCulture from the handle
   on the board, and watch the top run look human. */

export type Contest = {
  /** Short and unique; it names the contest's own board. Never reuse one. */
  id: string;
  title: string;
  /** What the winner gets, in plain words. */
  prize: string;
  /** ISO time with offset, e.g. "2027-01-02T00:00:00-05:00". */
  startsAt: string;
  endsAt: string;
};

export const CONTEST: Contest | null = null;
// Example:
// export const CONTEST: Contest | null = {
//   id: "jan-2027",
//   title: "First week of 2027",
//   prize: "250,000 $DEBT, locked 90 days",
//   startsAt: "2027-01-02T00:00:00-05:00",
//   endsAt: "2027-01-09T00:00:00-05:00",
// };

/** Handles kept off the board (lowercase, no @). */
export const HIDDEN_HANDLES: readonly string[] = [];

const WEEK = 7 * 86_400_000;

export type ContestStatus = "upcoming" | "live" | "ended";

export function contestStatus(contest: Contest | null = CONTEST, now = Date.now()): ContestStatus | null {
  if (!contest) return null;
  const start = Date.parse(contest.startsAt);
  const end = Date.parse(contest.endsAt);
  if (Number.isNaN(start) || Number.isNaN(end)) return null;
  if (now < start) return "upcoming";
  if (now < end) return "live";
  if (now < end + WEEK) return "ended";
  return null;
}

export function formatContestTime(iso: string): string {
  return new Intl.DateTimeFormat("en-US", {
    timeZone: "America/New_York",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZoneName: "short",
  }).format(new Date(iso));
}
