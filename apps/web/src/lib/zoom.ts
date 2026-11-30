/** Zoom for reading content (PDF notes and slides, Markdown notes). Pure helpers. */

export const ZOOM_MIN = 0.5;
/** In the page or a split-view pane. */
export const ZOOM_MAX = 2;
/** Full screen has room for more. */
export const ZOOM_MAX_FULL = 3;
export const ZOOM_STEP = 0.25;
/** How long the zoom transition runs (ms); PDF pages redraw sharp once it ends. */
export const ZOOM_TRANSITION_MS = 200;
/** Wheel distance (px) for one zoom step with Ctrl/Cmd held, so trackpad pinches aren't jumpy. */
export const WHEEL_STEP_PX = 60;

export function clampZoom(zoom: number, max = ZOOM_MAX): number {
  if (!Number.isFinite(zoom)) return 1;
  return Math.min(max, Math.max(ZOOM_MIN, Math.round(zoom * 100) / 100));
}

export function stepZoom(zoom: number, direction: 1 | -1, max = ZOOM_MAX): number {
  return clampZoom(zoom + direction * ZOOM_STEP, max);
}

export function zoomPercent(zoom: number): string {
  return `${Math.round(zoom * 100)}%`;
}

/**
 * Turns Ctrl/Cmd + wheel deltas into whole zoom steps. Returns the steps to apply (negative
 * deltaY, a wheel or pinch "up/out", zooms in) and the leftover distance to carry over.
 */
export function wheelSteps(carry: number, deltaY: number): { steps: number; carry: number } {
  const total = carry - deltaY;
  const steps = Math.trunc(total / WHEEL_STEP_PX);
  return { steps, carry: total - steps * WHEEL_STEP_PX };
}
