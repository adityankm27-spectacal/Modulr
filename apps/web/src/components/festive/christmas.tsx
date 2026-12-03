import { Snowflake } from "lucide-react";
import type { CSSProperties, ReactNode } from "react";
import { daysUntilChristmas } from "@/lib/christmas";
import { pluralize } from "@/lib/format";
import { cn } from "@/lib/utils";

/**
 * Seasonal Christmas decorations, shown while the `theme.christmas` setting is on.
 * Everything here is decorative (aria-hidden) and drawn with brand colours; motion only
 * runs for people who haven't asked for reduced motion.
 */

/** Candy-cane stripes for progress bars. */
export const CANDY_CANE = "repeating-linear-gradient(-45deg, #C41E3A 0 5px, #ffffff 5px 10px)";

/** Deep festive red for large surfaces: white text on it passes 4.5:1. */
export const FESTIVE_RED = "#C41E3A";

const BULB_COLORS = [
  "var(--color-red)",
  "var(--color-sunflower)",
  "var(--color-mint)",
  "var(--color-cobalt)",
  "var(--color-pink)",
];

/** Snow resting on the top edge of the header pill. */
export function SnowCap() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 600 14"
      preserveAspectRatio="none"
      className="pointer-events-none absolute inset-x-8 -top-[9px] h-[14px] w-[calc(100%-4rem)]"
    >
      <path
        d="M0 13 Q12 1 30 7 Q48 0 66 7 Q84 1 102 7 Q120 0 138 7 Q156 1 174 7 Q192 0 210 7 Q228 1 246 7 Q264 0 282 7 Q300 1 318 7 Q336 0 354 7 Q372 1 390 7 Q408 0 426 7 Q444 1 462 7 Q480 0 498 7 Q516 1 534 7 Q552 0 570 7 Q588 2 600 13 Z"
        fill="#ffffff"
        stroke="var(--line)"
        strokeWidth="1.5"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}

/** A string of twinkling bulbs hanging under the header. */
export function FairyLights({ count = 14 }: { count?: number }) {
  const bulbs = Array.from({ length: count }, (_, i) => i);
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none relative mx-auto -mt-1 h-6 max-w-6xl px-8 sm:px-10"
    >
      <svg
        viewBox="0 0 100 10"
        preserveAspectRatio="none"
        className="absolute inset-x-8 top-0 h-3 w-[calc(100%-4rem)] sm:inset-x-10 sm:w-[calc(100%-5rem)]"
      >
        <path
          d="M0 1 Q12.5 9 25 3 Q37.5 9 50 3 Q62.5 9 75 3 Q87.5 9 100 1"
          fill="none"
          stroke="var(--line)"
          strokeWidth="1.2"
          vectorEffect="non-scaling-stroke"
        />
      </svg>
      <div className="absolute inset-x-8 top-1 flex justify-between sm:inset-x-10">
        {bulbs.map((i) => (
          <span
            key={i}
            className={cn(
              "block h-3.5 w-2.5 rounded-full border-[1.5px] border-line motion-safe:animate-twinkle",
              // Fewer bulbs on small screens so they don't crowd.
              i % 2 === 1 && "max-sm:hidden",
            )}
            style={
              {
                background: BULB_COLORS[i % BULB_COLORS.length],
                marginTop: i % 2 === 0 ? 2 : 5,
                animationDelay: `${(i % 5) * -0.4}s`,
              } as CSSProperties
            }
          />
        ))}
      </div>
    </div>
  );
}

/** Santa hat that sits on the top-left of the logo mark. */
export function SantaHat({ className }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 30 24"
      className={cn(
        "pointer-events-none absolute -top-[13px] -left-[7px] h-[22px] w-[27px] -rotate-[18deg]",
        className,
      )}
    >
      <path
        d="M3 19 Q8 6 16 3 Q23 2 26 11 L28 18 Z"
        fill="var(--color-red)"
        stroke="#111018"
        strokeWidth="1.4"
      />
      <rect
        x="1"
        y="16"
        width="27"
        height="6"
        rx="3"
        fill="#fff"
        stroke="#111018"
        strokeWidth="1.3"
      />
      <circle cx="27" cy="11" r="3" fill="#fff" stroke="#111018" strokeWidth="1.2" />
    </svg>
  );
}

const ORNAMENTS = [
  { at: "top-0 right-28", size: 52, string: 34, color: "var(--color-mint)", delay: "0s" },
  { at: "top-0 right-12", size: 64, string: 70, color: "var(--color-sunflower)", delay: "-1.2s" },
  { at: "top-0 right-48", size: 44, string: 96, color: "var(--color-cobalt)", delay: "-2.4s" },
] as const;

/** Baubles hanging into the Home banner from its top edge. */
export function BannerOrnaments() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-y-0 right-0 -z-10 hidden w-72 md:block lg:hidden xl:block"
    >
      {ORNAMENTS.map(({ at, size, string, color, delay }) => (
        <span
          key={at}
          className={cn(
            "absolute flex origin-top flex-col items-center motion-safe:animate-swing",
            at,
          )}
          style={{ animationDelay: delay }}
        >
          <span className="block w-[2px] bg-sunflower" style={{ height: string }} />
          <span className="-mb-1 block h-2.5 w-3.5 rounded-sm border-2 border-[#111018] bg-sunflower" />
          <span
            className="relative block rounded-full border-[3px] border-[#111018] shadow-[0_4px_0_0_#111018]"
            style={{ width: size, height: size, background: color }}
          >
            <span className="absolute top-[22%] left-[22%] block size-[22%] rounded-full bg-white/70" />
          </span>
        </span>
      ))}
    </div>
  );
}

const FLAKES = [
  [6, 12, 2.5],
  [14, 64, 2],
  [22, 30, 3],
  [31, 80, 2],
  [38, 18, 2.5],
  [47, 55, 2],
  [55, 26, 3],
  [62, 74, 2],
  [70, 40, 2.5],
  [78, 12, 2],
  [86, 66, 3],
  [94, 34, 2],
] as const;

/** Snow drifting down inside a banner. */
export function BannerSnow() {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
      {FLAKES.map(([left, top, r], i) => (
        <span
          key={i}
          className="absolute block rounded-full bg-white/80 motion-safe:animate-snow"
          style={{
            left: `${left}%`,
            top: `${top}%`,
            width: r * 2,
            height: r * 2,
            animationDelay: `${i * -0.9}s`,
            animationDuration: `${7 + (i % 4)}s`,
          }}
        />
      ))}
    </div>
  );
}

/** A snow drift along the bottom edge of a banner. */
export function SnowDrift() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 400 24"
      preserveAspectRatio="none"
      className="pointer-events-none absolute inset-x-0 bottom-0 -z-10 h-6 w-full"
    >
      <path
        d="M0 14 Q40 2 90 12 Q140 0 200 11 Q260 1 320 12 Q370 3 400 10 L400 24 L0 24 Z"
        fill="#ffffff"
      />
    </svg>
  );
}

/**
 * Ribbon and bow that gift-wrap a subject card in its own colour. The ribbons run behind the
 * card's icon tile and arrow button, and the bow sits on the top edge above the arrow.
 */
export function GiftRibbon() {
  return (
    <span aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10">
      <span className="absolute inset-y-0 right-[2.375rem] block w-3 bg-(--tone)" />
      <span className="absolute inset-x-0 top-[2.875rem] block h-3 bg-(--tone)" />
      <svg viewBox="0 0 40 22" className="absolute top-0.5 right-[1.3rem] h-[22px] w-[40px]">
        <path
          d="M20 11 Q5 -1 4 10 Q4 21 20 11 Q35 -1 36 10 Q36 21 20 11"
          fill="var(--tone)"
          stroke="var(--line)"
          strokeWidth="2"
          strokeLinejoin="round"
        />
        <circle cx="20" cy="11" r="3.5" fill="var(--tone)" stroke="var(--line)" strokeWidth="2" />
      </svg>
    </span>
  );
}

/** "Christmas in N days" card for the dashboard. */
export function ChristmasCountdown() {
  const days = daysUntilChristmas();
  return (
    <div
      className="relative isolate mb-6 overflow-hidden rounded-[1.5rem] border-[3px] border-line p-5 text-center text-white shadow-[0_6px_0_0_var(--line)]"
      style={{ background: FESTIVE_RED }}
    >
      <BannerSnow />
      <p className="text-sm font-extrabold">{days === 0 ? "It's here" : "Christmas in"}</p>
      <p className="mt-1 font-display text-4xl font-black tracking-[-0.03em]">
        {days === 0 ? "Merry Christmas" : pluralize(days, "day")}
      </p>
      <SnowDrift />
    </div>
  );
}

const BACKDROP_FLAKES = Array.from({ length: 28 }, (_, i) => ({
  left: (i * 37 + 11) % 100,
  size: 4 + ((i * 7) % 5),
  duration: 14 + ((i * 5) % 11),
  delay: -((i * 3.7) % 24),
}));

/**
 * Snow falling slowly behind every page. It sits behind the content (cards and panels stay
 * clear), so reading pages are not disturbed. Without motion the flakes simply rest in place.
 */
export function SnowBackdrop() {
  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
      {BACKDROP_FLAKES.map(({ left, size, duration, delay }, i) => (
        <span
          key={i}
          className="absolute block rounded-full bg-periwinkle/70 motion-safe:animate-snowfall dark:bg-white/50"
          style={{
            left: `${left}%`,
            top: `${(i * 29) % 100}%`,
            width: size,
            height: size,
            animationDuration: `${duration}s`,
            animationDelay: `${delay}s`,
          }}
        />
      ))}
    </div>
  );
}

/** Festive red chip, for above page titles. */
export function FestiveChip({
  children = "Merry Christmas",
  className,
}: {
  children?: ReactNode;
  className?: string;
}) {
  return (
    <p
      className={cn(
        "inline-flex -rotate-2 items-center gap-1.5 rounded-full border-[3px] border-line px-3 py-1 text-sm font-extrabold text-white motion-safe:animate-rise",
        className,
      )}
      style={{ background: FESTIVE_RED }}
    >
      <Snowflake className="size-4" aria-hidden="true" />
      {children}
    </p>
  );
}

/**
 * Santa's sleigh riding the scroll-progress bar at the top of the page. Moved by CSS alone
 * (`.scroll-sleigh` in globals.css), so it only appears where scroll-driven animation is
 * supported and motion isn't reduced.
 */
export function ScrollSleigh() {
  return (
    <svg aria-hidden="true" viewBox="0 0 120 44" className="scroll-sleigh">
      <path
        d="M2 32 Q8 24 18 26 L22 20 L28 20 L26 28 Q30 32 40 32"
        fill="none"
        stroke="#7A4A1E"
        strokeWidth="3"
        strokeLinecap="round"
      />
      <circle cx="20" cy="17" r="5" fill="#7A4A1E" />
      <circle cx="16" cy="19" r="1.8" fill="#FF2E4D" />
      <path d="M22 12 l-2 -6 M24 12 l3 -6" stroke="#7A4A1E" strokeWidth="1.6" />
      <path d="M26 22 Q40 20 52 24" stroke="#111018" strokeWidth="1" fill="none" />
      <path
        d="M50 32 Q52 18 66 18 L96 18 Q102 32 92 34 Z"
        fill="#C41E3A"
        stroke="#111018"
        strokeWidth="2"
      />
      <path
        d="M46 38 Q70 42 104 36"
        fill="none"
        stroke="#FFC629"
        strokeWidth="3"
        strokeLinecap="round"
      />
      <circle cx="80" cy="11" r="7" fill="#FFD9B8" stroke="#111018" strokeWidth="1.5" />
      <path d="M73 9 Q80 -4 88 8 Z" fill="#C41E3A" stroke="#111018" strokeWidth="1.4" />
      <circle cx="89" cy="7" r="2.5" fill="#fff" stroke="#111018" />
      <path d="M74 14 Q80 24 86 14" fill="#fff" stroke="#111018" strokeWidth="1" />
    </svg>
  );
}

const LIGHT_COLORS = BULB_COLORS;
/** Bulbs along the long edges (every other one hidden on phones) and the short edges. */
const EDGE_BULBS = Array.from({ length: 14 }, (_, i) => (i + 0.5) / 14);
const SIDE_BULBS = [0.25, 0.5, 0.75];

/**
 * A string of fairy lights wrapped all the way round a card. Put it inside a `relative`
 * wrapper around the card; it draws a wire just outside the card's edge with twinkling
 * bulbs on it.
 */
export function CardLights() {
  const bulbs: { left: string; top: string; vertical: boolean; phone: boolean }[] = [
    ...EDGE_BULBS.map((t, i) => ({
      left: `${t * 100}%`,
      top: "0%",
      vertical: false,
      phone: i % 2 === 0,
    })),
    ...SIDE_BULBS.map((t) => ({ left: "100%", top: `${t * 100}%`, vertical: true, phone: true })),
    ...EDGE_BULBS.map((t, i) => ({
      left: `${(1 - t) * 100}%`,
      top: "100%",
      vertical: false,
      phone: i % 2 === 0,
    })),
    ...SIDE_BULBS.map((t) => ({
      left: "0%",
      top: `${(1 - t) * 100}%`,
      vertical: true,
      phone: true,
    })),
  ];
  return (
    <span aria-hidden="true" className="pointer-events-none absolute -inset-[7px] z-10 block">
      <span className="absolute inset-0 block rounded-[1.5rem] border-[1.5px] border-line" />
      {bulbs.map(({ left, top, vertical, phone }, i) => (
        <span
          key={i}
          className={cn(
            "absolute block h-3.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-[1.5px] border-line motion-safe:animate-twinkle",
            vertical && "rotate-90",
            !phone && "max-sm:hidden",
          )}
          style={{
            left,
            top,
            background: LIGHT_COLORS[i % LIGHT_COLORS.length],
            animationDelay: `${(i % 5) * -0.36}s`,
          }}
        />
      ))}
    </span>
  );
}
