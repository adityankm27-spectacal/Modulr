/**
 * Short notes beside the module's slides (`?tab=notes&split=1`). Pure helpers, kept apart
 * from the component so they can be tested without a browser.
 */

/** Share of the space the notes pane takes when split view opens. */
export const SPLIT_DEFAULT_RATIO = 0.5;
/** Neither pane can be dragged smaller than this share. */
export const SPLIT_MIN_RATIO = 0.25;
export const SPLIT_MAX_RATIO = 0.75;
/** Matches the enter/leave transition in the split layout (ms). */
export const SPLIT_TRANSITION_MS = 300;

/** `?split=1` turns split view on; anything else (or a repeated param's other values) leaves it off. */
export function parseSplit(value: string | string[] | undefined): boolean {
  const raw = Array.isArray(value) ? value[0] : value;
  return raw === "1";
}

export function clampRatio(ratio: number): number {
  if (!Number.isFinite(ratio)) return SPLIT_DEFAULT_RATIO;
  return Math.min(SPLIT_MAX_RATIO, Math.max(SPLIT_MIN_RATIO, ratio));
}

/**
 * The notes pane's share for a pointer at `position` along a container that starts at
 * `start` and is `size` long (x and width side by side, y and height when stacked).
 */
export function ratioAt(position: number, start: number, size: number): number {
  if (size <= 0) return SPLIT_DEFAULT_RATIO;
  return clampRatio((position - start) / size);
}

/** The current URL with split view turned on or off; every other param is kept. */
export function withSplit(href: string, on: boolean): string {
  const url = new URL(href, "http://localhost");
  if (on) url.searchParams.set("split", "1");
  else url.searchParams.delete("split");
  const search = url.searchParams.toString();
  return `${url.pathname}${search ? `?${search}` : ""}${url.hash}`;
}
