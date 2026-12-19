/** The Christmas 2026 draw: one registered subscriber wins ₹400. Paying students only. */
export const GIVEAWAY = {
  id: "christmas-2026",
  prizeRupees: 400,
  /** Entries close at the end of 18 December, India time (18:30 UTC). */
  closesAt: new Date("2026-12-18T18:30:00Z"),
  /** How the closing day reads to students. */
  closesLabel: "18 December",
} as const;

/** Whether students can still register for the draw. */
export function giveawayOpen(now: Date = new Date()): boolean {
  return now.getTime() < GIVEAWAY.closesAt.getTime();
}

/** The announced winner, shown to every visitor until the end of 31 December, India time. */
export const GIVEAWAY_WINNER = {
  name: "Manan Gupta",
  shownUntil: new Date("2026-12-31T18:30:00Z"),
} as const;

/** Whether the winner should be on the site: after the draw closes, until `shownUntil`. */
export function showGiveawayWinner(now: Date = new Date()): boolean {
  return !giveawayOpen(now) && now.getTime() < GIVEAWAY_WINNER.shownUntil.getTime();
}
