"use client";

import { Columns2, GripVertical, X } from "lucide-react";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from "react";
import { Button } from "@/components/ui/button";
import {
  clampRatio,
  ratioAt,
  SPLIT_DEFAULT_RATIO,
  SPLIT_TRANSITION_MS,
  withSplit,
} from "@/lib/split-view";
import { cn } from "@/lib/utils";

/**
 * closed: the notes sit in the page as usual.
 * opening / closing: the workspace is on screen with the notes still full width and the
 * slides pane off to the side, so the change into (or out of) split view can animate.
 * open: notes and slides side by side.
 */
type Phase = "closed" | "opening" | "open" | "closing";

interface SplitViewState {
  available: boolean;
  open: boolean;
  toggle: () => void;
}

const SplitViewContext = createContext<SplitViewState | null>(null);

/** The notes and slides panes stack below this width (Tailwind's `md`). */
const SIDE_BY_SIDE = "(min-width: 48rem)";
const KEY_STEP = 0.05;

function reducedMotion() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/**
 * Short notes with the module's slides beside them, so a student can check the teacher's
 * slides when a note is too brief. Wraps the notes tab: closed, it renders the notes as
 * they are; open, the same notes element moves into a full-screen workspace (so the PDF,
 * its marks and zoom are kept, not reloaded) with the slides in a second pane.
 * `?split=1` keeps it open across a reload.
 */
export function SplitView({
  children,
  slides,
  initialOpen,
}: {
  children: ReactNode;
  /** The module's slides, or null when it has none (the button is then disabled). */
  slides: ReactNode | null;
  initialOpen: boolean;
}) {
  const available = slides !== null;
  const [phase, setPhase] = useState<Phase>(available && initialOpen ? "open" : "closed");
  const [ratio, setRatio] = useState(SPLIT_DEFAULT_RATIO);
  const [dragging, setDragging] = useState(false);

  const rootRef = useRef<HTMLDivElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const notesRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  /** How far into the notes the reader was, carried between the page and the pane. */
  const scrollRef = useRef(0);
  const returnFocusRef = useRef<HTMLElement | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const overlay = phase !== "closed";
  const sideOpen = phase === "open";

  const open = useCallback(() => {
    if (!available) return;
    const root = rootRef.current;
    scrollRef.current = root ? Math.max(0, -root.getBoundingClientRect().top) : 0;
    returnFocusRef.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    clearTimeout(timerRef.current);
    setPhase("opening");
    window.history.replaceState(null, "", withSplit(window.location.href, true));
  }, [available]);

  const close = useCallback(() => {
    scrollRef.current = notesRef.current?.scrollTop ?? 0;
    clearTimeout(timerRef.current);
    window.history.replaceState(null, "", withSplit(window.location.href, false));
    if (reducedMotion()) {
      setPhase("closed");
      return;
    }
    setPhase("closing");
    timerRef.current = setTimeout(() => setPhase("closed"), SPLIT_TRANSITION_MS);
  }, []);

  useEffect(() => () => clearTimeout(timerRef.current), []);

  // Entering: draw one frame at full width, then narrow, so the browser animates the change.
  useLayoutEffect(() => {
    if (phase !== "opening") return;
    const notes = notesRef.current;
    if (notes) notes.scrollTop = scrollRef.current;
    if (reducedMotion()) {
      setPhase("open");
      return;
    }
    let second = 0;
    const first = requestAnimationFrame(() => {
      second = requestAnimationFrame(() => setPhase("open"));
    });
    return () => {
      cancelAnimationFrame(first);
      cancelAnimationFrame(second);
    };
  }, [phase]);

  // Back in the page: keep the reader at the part of the notes they were looking at.
  useLayoutEffect(() => {
    if (phase !== "closed") return;
    const root = rootRef.current;
    if (!root || scrollRef.current === 0) return;
    const top = root.getBoundingClientRect().top + window.scrollY + scrollRef.current;
    scrollRef.current = 0;
    window.scrollTo({ top, behavior: "instant" });
    const back = returnFocusRef.current;
    returnFocusRef.current = null;
    if (back?.isConnected) back.focus({ preventScroll: true });
  }, [phase]);

  useEffect(() => {
    if (phase === "open" && returnFocusRef.current)
      closeRef.current?.focus({ preventScroll: true });
  }, [phase]);

  // The page behind the workspace shouldn't scroll; Esc leaves split view.
  useEffect(() => {
    if (!overlay) return;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      // Esc in native full screen is the browser's (it leaves full screen first).
      if (e.key === "Escape" && !document.fullscreenElement) close();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = overflow;
      window.removeEventListener("keydown", onKey);
    };
  }, [overlay, close]);

  const resizeTo = (e: ReactPointerEvent) => {
    const body = bodyRef.current;
    if (!body) return;
    const rect = body.getBoundingClientRect();
    setRatio(
      window.matchMedia(SIDE_BY_SIDE).matches
        ? ratioAt(e.clientX, rect.left, rect.width)
        : ratioAt(e.clientY, rect.top, rect.height),
    );
  };

  const onDividerKey = (e: ReactKeyboardEvent) => {
    const less = e.key === "ArrowLeft" || e.key === "ArrowUp";
    const more = e.key === "ArrowRight" || e.key === "ArrowDown";
    if (e.key === "Home") setRatio(clampRatio(0));
    else if (e.key === "End") setRatio(clampRatio(1));
    else if (less || more) setRatio((r) => clampRatio(r + (more ? KEY_STEP : -KEY_STEP)));
    else return;
    e.preventDefault();
  };

  const state: SplitViewState = {
    available,
    open: overlay && phase !== "closing",
    toggle: () => (overlay ? close() : open()),
  };

  // The element tree keeps the same shape open or closed (null placeholders), so the notes
  // stay mounted when they move into the workspace.
  return (
    <SplitViewContext.Provider value={state}>
      <div
        ref={rootRef}
        role={overlay ? "region" : undefined}
        aria-label={overlay ? "Short notes beside slides" : undefined}
        className={overlay ? "fixed inset-0 z-50 flex flex-col bg-background" : undefined}
      >
        {overlay ? (
          <div
            className={cn(
              "flex shrink-0 items-center justify-between gap-3 border-b-2 bg-background px-4 py-2 transition-[translate,opacity] duration-300 ease-out sm:px-6",
              !sideOpen && "-translate-y-full opacity-0",
            )}
          >
            <p className="flex min-w-0 items-center gap-2 font-extrabold">
              <Columns2 className="size-5 shrink-0" aria-hidden="true" />
              <span className="truncate">Notes beside slides</span>
            </p>
            <Button ref={closeRef} variant="outline" size="sm" onClick={close}>
              <X aria-hidden="true" />
              Close
            </Button>
          </div>
        ) : null}
        <div
          ref={bodyRef}
          className={
            overlay
              ? cn("flex min-h-0 flex-1 flex-col md:flex-row", dragging && "select-none")
              : undefined
          }
        >
          <div
            ref={notesRef}
            className={
              overlay
                ? cn(
                    "min-h-0 min-w-0 shrink-0 overflow-y-auto overscroll-contain px-4 py-4 sm:px-6",
                    !dragging && "transition-[flex-basis] duration-300 ease-out",
                  )
                : undefined
            }
            style={overlay ? { flexBasis: sideOpen ? `${ratio * 100}%` : "100%" } : undefined}
          >
            {overlay ? <PaneLabel>Short notes</PaneLabel> : null}
            <div className={overlay ? "mx-auto max-w-3xl" : undefined}>{children}</div>
          </div>
          {overlay ? (
            <div
              role="separator"
              tabIndex={0}
              aria-label="Resize notes and slides"
              aria-orientation="vertical"
              aria-valuemin={25}
              aria-valuemax={75}
              aria-valuenow={Math.round(ratio * 100)}
              onPointerDown={(e) => {
                e.currentTarget.setPointerCapture(e.pointerId);
                setDragging(true);
              }}
              onPointerMove={(e) => {
                if (dragging) resizeTo(e);
              }}
              onPointerUp={() => setDragging(false)}
              onPointerCancel={() => setDragging(false)}
              onKeyDown={onDividerKey}
              className={cn(
                "group flex shrink-0 touch-none items-center justify-center bg-muted transition-opacity duration-300 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-ring",
                "h-4 w-full cursor-row-resize border-y-2 md:h-full md:w-4 md:cursor-col-resize md:border-x-2 md:border-y-0",
                !sideOpen && "opacity-0",
              )}
            >
              <GripVertical
                className="size-4 rotate-90 text-muted-foreground transition-colors group-hover:text-foreground md:rotate-0"
                aria-hidden="true"
              />
            </div>
          ) : null}
          {overlay ? (
            <div
              className={cn(
                "min-h-0 min-w-0 flex-1 overflow-y-auto overscroll-contain px-4 py-4 sm:px-6",
                // No translate once open: it would trap the slides' own full-screen overlay.
                "transition-[translate,opacity] duration-300 ease-out",
                !sideOpen && "translate-y-1/3 opacity-0 md:translate-x-1/2 md:translate-y-0",
              )}
            >
              <PaneLabel>Slides</PaneLabel>
              <div className="mx-auto max-w-3xl">{slides}</div>
            </div>
          ) : null}
        </div>
      </div>
    </SplitViewContext.Provider>
  );
}

function PaneLabel({ children }: { children: ReactNode }) {
  return (
    <h2 className="mx-auto mb-3 max-w-3xl font-mono text-sm font-semibold tracking-normal text-muted-foreground uppercase">
      {children}
    </h2>
  );
}

/**
 * True inside an open split view (either pane). Zoom is offered only there and in full
 * screen; the normal notes page keeps a plain toolbar.
 */
export function useInSplitView(): boolean {
  return useContext(SplitViewContext)?.open ?? false;
}

/**
 * The "Split view" button beside Mark and Full screen. Renders nothing outside a
 * SplitView (e.g. the Slides tab or an admin preview).
 */
export function SplitViewButton() {
  const state = useContext(SplitViewContext);
  const tipId = useId();
  if (!state) return null;

  if (!state.available) {
    // aria-disabled rather than disabled: a disabled button gets no hover or focus, so the
    // reason would never show.
    return (
      <span className="group relative inline-flex">
        <Button
          variant="outline"
          size="sm"
          aria-disabled="true"
          aria-describedby={tipId}
          className="cursor-not-allowed opacity-50 hover:translate-y-0 hover:shadow-[0_4px_0_0_var(--line)] active:translate-y-0 active:shadow-[0_4px_0_0_var(--line)]"
        >
          <Columns2 aria-hidden="true" />
          Split view
        </Button>
        <span
          id={tipId}
          role="tooltip"
          className="pointer-events-none absolute top-full right-0 z-20 mt-2 w-56 rounded-xl border-2 border-line bg-card px-3 py-2 text-sm font-semibold opacity-0 shadow-[0_4px_0_0_var(--line)] transition-opacity duration-150 group-focus-within:opacity-100 group-hover:opacity-100"
        >
          No slides for this module yet, so there&apos;s nothing to compare with.
        </span>
      </span>
    );
  }

  return (
    <Button
      variant={state.open ? "sunflower" : "outline"}
      size="sm"
      aria-pressed={state.open}
      onClick={state.toggle}
    >
      <Columns2 aria-hidden="true" />
      {/* Icon only in a narrow toolbar; the label stays for screen readers. */}
      <span className="@max-sm:sr-only">{state.open ? "Close split" : "Split view"}</span>
    </Button>
  );
}
