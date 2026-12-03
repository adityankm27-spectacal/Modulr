/** Whole days from `now` until the next Christmas Day (0 on the day itself), in India time. */
export function daysUntilChristmas(now: Date = new Date()): number {
  // Calendar dates in IST, so the count changes at midnight for students in India.
  const ist = new Date(now.getTime() + 330 * 60 * 1000);
  const year = ist.getUTCFullYear();
  const today = Date.UTC(year, ist.getUTCMonth(), ist.getUTCDate());
  let christmas = Date.UTC(year, 11, 25);
  if (today > christmas) christmas = Date.UTC(year + 1, 11, 25);
  return Math.round((christmas - today) / 86_400_000);
}
