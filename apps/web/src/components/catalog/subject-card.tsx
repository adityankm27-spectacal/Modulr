"use client";

import { ArrowUpRight, History } from "lucide-react";
import { GiftRibbon } from "@/components/festive/christmas";
import { IntentLink as Link } from "@/components/intent-link";
import type { CSSProperties, PointerEvent } from "react";
import { pluralize } from "@/lib/format";
import type { SubjectIcon, SubjectTone } from "@/lib/subject-style";
import { cn } from "@/lib/utils";
import { SUBJECT_ICON, SUBJECT_TONE } from "./subject-visuals";

/** Moves the glow to the pointer; CSS does the rest. */
function trackPointer(event: PointerEvent<HTMLElement>) {
  const card = event.currentTarget;
  if (card.dataset.frame) return; // at most one update per frame
  const { clientX, clientY } = event;
  card.dataset.frame = "1";
  requestAnimationFrame(() => {
    delete card.dataset.frame;
    const rect = card.getBoundingClientRect();
    card.style.setProperty("--x", `${Math.round(clientX - rect.left)}px`);
    card.style.setProperty("--y", `${Math.round(clientY - rect.top)}px`);
  });
}

export function SubjectCard({
  href,
  name,
  description,
  moduleCount,
  freeModules = [],
  icon,
  tone,
  index,
  meta,
  festive = false,
}: {
  href: string;
  name: string;
  description: string | null;
  moduleCount: number;
  /** Numbers of this subject's free modules. */
  freeModules?: number[];
  /** A subject's icon, or "pyq" for the PYQ papers card. */
  icon: SubjectIcon | "pyq";
  tone: SubjectTone;
  index: number;
  /** Shown at the bottom instead of the module count. */
  meta?: string;
  /** Gift-wrap the card for the Christmas theme. */
  festive?: boolean;
}) {
  const Icon = icon === "pyq" ? History : SUBJECT_ICON[icon];
  const { tile, color, ink } = SUBJECT_TONE[tone];

  return (
    <Link
      href={href}
      // Loads on hover, focus or the start of a tap, not for every card on screen.
      onPointerMove={trackPointer}
      style={
        { "--tone": color, "--tone-ink": ink, animationDelay: `${index * 70}ms` } as CSSProperties
      }
      className="group relative isolate flex h-full flex-col overflow-hidden rounded-[1.75rem] border-[3px] border-line bg-card p-6 shadow-[0_7px_0_0_var(--tone)] transition-[translate,box-shadow] duration-200 hover:-translate-y-1 hover:shadow-[0_11px_0_0_var(--tone)] focus-visible:-translate-y-1 focus-visible:shadow-[0_11px_0_0_var(--tone)] focus-visible:outline-none active:translate-y-1 active:shadow-none motion-safe:animate-rise"
    >
      {/* Soft glow in the subject's colour that follows the pointer. */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10 opacity-0 transition-opacity duration-300 group-hover:opacity-100"
        style={{
          background:
            "radial-gradient(260px circle at var(--x, 50%) var(--y, 50%), color-mix(in oklab, var(--tone) 22%, transparent), transparent 70%)",
        }}
      />
      {festive ? <GiftRibbon /> : null}

      <span className="flex items-start justify-between gap-3">
        <span
          className={cn(
            "flex size-14 items-center justify-center rounded-2xl border-[3px] border-line transition-transform duration-300 group-hover:scale-110 group-hover:-rotate-6",
            tile,
          )}
        >
          <Icon className="size-7" aria-hidden="true" />
        </span>
        <span className="flex size-10 items-center justify-center rounded-full bg-muted text-muted-foreground transition-[translate,background-color,color] duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:bg-(--tone) group-hover:text-(--tone-ink)">
          <ArrowUpRight className="size-5" aria-hidden="true" />
        </span>
      </span>

      <span
        className={cn("mt-6 font-display text-2xl font-black leading-tight", festive && "pr-12")}
      >
        {name}
      </span>
      {description ? (
        <span className={cn("mt-2 line-clamp-2 text-sm text-muted-foreground", festive && "pr-12")}>
          {description}
        </span>
      ) : null}
      <span className="mt-auto pt-4 text-sm font-bold">
        {meta ? (
          meta
        ) : moduleCount > 0 ? (
          <span className="flex flex-wrap items-center gap-2">
            {pluralize(moduleCount, "module")}
            {freeModules.length > 0 ? (
              <span className="rounded-full border-2 border-line bg-mint px-2.5 py-0.5 text-xs font-extrabold text-ink">
                {freeModules.length === 1 ? `Module ${freeModules[0]} free` : "Free modules"}
              </span>
            ) : null}
          </span>
        ) : (
          <span className="rounded-full bg-muted px-2.5 py-1 text-xs text-muted-foreground">
            Coming soon
          </span>
        )}
      </span>
    </Link>
  );
}
