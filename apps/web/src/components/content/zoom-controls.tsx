"use client";

import { ZoomIn, ZoomOut } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode, type RefObject } from "react";
import { useInSplitView } from "@/components/catalog/split-view";
import { cn } from "@/lib/utils";
import { clampZoom, stepZoom, wheelSteps, ZOOM_MAX, ZOOM_MIN, zoomPercent } from "@/lib/zoom";

const segment =
  "inline-flex min-h-11 min-w-11 items-center justify-center px-3 transition-colors hover:bg-muted focus-visible:z-10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:pointer-events-none disabled:opacity-40 [&_svg]:size-5";

/**
 * Zoom out, reset (shows the level) and zoom in, as one chunky pill so it stays compact in a
 * narrow split-view pane.
 */
export function ZoomControls({
  zoom,
  onZoom,
  max = ZOOM_MAX,
  className,
}: {
  zoom: number;
  onZoom: (zoom: number) => void;
  max?: number;
  className?: string;
}) {
  return (
    <div
      role="group"
      aria-label="Zoom"
      className={cn(
        "inline-flex items-stretch overflow-hidden rounded-full border-[3px] border-line bg-card font-extrabold shadow-[0_4px_0_0_var(--line)]",
        className,
      )}
    >
      <button
        type="button"
        className={segment}
        onClick={() => onZoom(stepZoom(zoom, -1, max))}
        disabled={zoom <= ZOOM_MIN}
        aria-label="Zoom out"
      >
        <ZoomOut aria-hidden="true" />
      </button>
      <button
        type="button"
        className={cn(segment, "min-w-15 border-x-2 border-line font-mono text-sm tabular-nums")}
        onClick={() => onZoom(1)}
        aria-label={`Reset zoom, now ${zoomPercent(zoom)}`}
      >
        {zoomPercent(zoom)}
      </button>
      <button
        type="button"
        className={segment}
        onClick={() => onZoom(stepZoom(zoom, 1, max))}
        disabled={zoom >= max}
        aria-label="Zoom in"
      >
        <ZoomIn aria-hidden="true" />
      </button>
    </div>
  );
}

/**
 * Ctrl/Cmd + wheel (and trackpad pinch, which browsers report the same way) over `ref`
 * zooms that content only. Plain scrolling is left alone.
 */
export function useWheelZoom(
  ref: RefObject<HTMLElement | null>,
  setZoom: (update: (zoom: number) => number) => void,
  max = ZOOM_MAX,
  /** Pass false until the element is rendered (e.g. while a PDF loads). */
  active = true,
) {
  const carry = useRef(0);
  useEffect(() => {
    const el = ref.current;
    if (!active || !el) return;
    const onWheel = (e: WheelEvent) => {
      if (!e.ctrlKey && !e.metaKey) return;
      e.preventDefault();
      const next = wheelSteps(carry.current, e.deltaY);
      carry.current = next.carry;
      if (next.steps !== 0) setZoom((z) => clampZoom(z + next.steps * 0.25, max));
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [ref, setZoom, max, active]);
}

/**
 * Markdown notes, zoomable inside a split-view pane. CSS `zoom` scales the text and lets it reflow to the
 * pane's width, so zooming in never scrolls sideways.
 */
export function ZoomableContent({
  children,
  actions,
}: {
  children: ReactNode;
  actions?: ReactNode;
}) {
  const inSplit = useInSplitView();
  const [zoom, setZoom] = useState(1);
  const ref = useRef<HTMLDivElement>(null);
  // Zoom only in a split-view pane; the normal notes page has none.
  useEffect(() => {
    if (!inSplit) setZoom(1);
  }, [inSplit]);
  useWheelZoom(ref, setZoom, undefined, inSplit);
  return (
    <div ref={ref}>
      <div className="mb-4 flex flex-wrap items-center justify-end gap-2 @container">
        {inSplit ? <ZoomControls zoom={zoom} onZoom={setZoom} /> : null}
        {actions}
      </div>
      <div className="min-w-0 transition-[zoom] duration-200 ease-out" style={{ zoom }}>
        {children}
      </div>
    </div>
  );
}
