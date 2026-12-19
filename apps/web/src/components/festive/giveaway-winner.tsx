"use client";

import { PartyPopper, RotateCcw, Sparkles, Trophy, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { ConfettiCanvas } from "@/components/festive/confetti-canvas";
import { cn } from "@/lib/utils";

const LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
const TILE_TONES = [
  "bg-sunflower text-ink",
  "bg-pink text-ink",
  "bg-mint text-ink",
  "bg-periwinkle text-ink",
  "bg-orange text-ink",
];
/** The letters spin for a while, then stop one after another. */
const SPIN_MS = 1500;
const LOCK_EVERY_MS = 170;

function wasRevealed(key: string): boolean {
  try {
    return window.localStorage.getItem(key) === "1";
  } catch {
    return false;
  }
}

function rememberRevealed(key: string) {
  try {
    window.localStorage.setItem(key, "1");
  } catch {
    // Storage is blocked: the winner is simply a secret again on the next visit.
  }
}

/**
 * The winner's name as a row of letter tiles. Tiles from `locked` onwards still spin:
 * `tick` picks which letter each one shows.
 */
function NameTiles({ name, locked, tick }: { name: string; locked: number; tick: number }) {
  let index = -1;
  return (
    <span aria-hidden="true" className="flex flex-wrap justify-center gap-x-8 gap-y-3">
      {name.split(" ").map((word, w) => (
        <span key={w} className="flex gap-1.5 sm:gap-2">
          {[...word.toUpperCase()].map((letter) => {
            index += 1;
            const i = index;
            const done = i < locked;
            return (
              <span
                // Remounting when it locks plays the landing animation.
                key={`${i}-${done}`}
                className={cn(
                  "flex aspect-[4/5] w-[min(15vw,4.5rem)] items-center justify-center rounded-xl border-[3px] border-white font-display text-[min(8.5vw,2.6rem)] font-black sm:rounded-2xl",
                  done
                    ? cn(
                        "shadow-[0_6px_0_0_#fff] motion-safe:animate-tile-land",
                        TILE_TONES[i % TILE_TONES.length],
                      )
                    : "bg-white/10 text-white/70",
                )}
              >
                {done ? letter : LETTERS[(tick * 7 + i * 11) % LETTERS.length]}
              </span>
            );
          })}
        </span>
      ))}
    </span>
  );
}

/** The full-screen reveal. Mounted fresh each time it plays. */
function Reveal({
  name,
  prize,
  onWon,
  onClose,
  onReplay,
}: {
  name: string;
  prize: string;
  /** The name is out: the letters have all landed. */
  onWon: () => void;
  onClose: () => void;
  onReplay: () => void;
}) {
  const letters = name.replaceAll(" ", "").length;
  const [tick, setTick] = useState(0);
  const [locked, setLocked] = useState(0);
  const won = locked >= letters;

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setLocked(letters);
      return;
    }
    const started = performance.now();
    const timer = window.setInterval(() => {
      const passed = performance.now() - started - SPIN_MS;
      const count = Math.max(0, Math.min(letters, Math.floor(passed / LOCK_EVERY_MS)));
      setTick((t) => t + 1);
      setLocked(count);
      if (count === letters) window.clearInterval(timer);
    }, 60);
    return () => window.clearInterval(timer);
  }, [letters]);

  useEffect(() => {
    if (won) onWon();
  }, [won, onWon]);

  return (
    <div className="relative isolate flex min-h-full flex-col items-center justify-center overflow-hidden bg-ink px-4 py-10 text-center text-white sm:py-16">
      {/* Sunburst turning behind the name once it's out. */}
      <div
        aria-hidden="true"
        className={cn(
          "pointer-events-none absolute top-1/2 left-1/2 -z-20 size-[220vmax] -translate-1/2 transition-opacity duration-700",
          won ? "opacity-100" : "opacity-0",
        )}
      >
        <div className="size-full bg-[repeating-conic-gradient(#2343ff_0deg_12deg,#1a32c4_12deg_24deg)] motion-safe:animate-sunburst" />
      </div>
      {/* Two spotlights hunting for the winner. */}
      {won ? null : (
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10">
          <span className="absolute -bottom-10 left-[12%] h-[130%] w-[34vmin] origin-bottom bg-linear-to-t from-sunflower/50 to-transparent [clip-path:polygon(44%_100%,56%_100%,100%_0,0_0)] motion-safe:animate-spotlight" />
          <span className="absolute right-[12%] -bottom-10 h-[130%] w-[34vmin] origin-bottom bg-linear-to-t from-pink/50 to-transparent [clip-path:polygon(44%_100%,56%_100%,100%_0,0_0)] motion-safe:animate-spotlight [animation-delay:-0.8s]" />
        </div>
      )}
      {won ? (
        <>
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 z-20 bg-white opacity-0 motion-safe:animate-flash"
          />
          <ConfettiCanvas className="pointer-events-none absolute inset-0 z-10 size-full" />
        </>
      ) : null}

      <button
        type="button"
        onClick={onClose}
        aria-label="Close"
        className="absolute top-4 right-4 z-30 flex size-12 items-center justify-center rounded-full border-[3px] border-ink bg-white text-ink shadow-[0_3px_0_0_var(--color-ink)] transition-[translate,box-shadow] hover:-translate-y-0.5 active:translate-y-0.5 active:shadow-none"
      >
        <X className="size-5" aria-hidden="true" />
      </button>

      <div className="flex h-32 items-end sm:h-40">
        {won ? (
          <span className="flex size-28 items-center justify-center rounded-full border-[4px] border-white bg-sunflower text-ink shadow-[0_8px_0_0_#fff] motion-safe:animate-trophy-drop sm:size-36">
            <Trophy className="size-14 sm:size-20" aria-hidden="true" />
          </span>
        ) : null}
      </div>
      <p className="mt-8 font-display text-lg font-black sm:text-2xl">
        {won ? "We have a winner!" : "And the winner is…"}
      </p>
      <h2 id="winner-title" className="mt-6">
        <span className="sr-only" aria-live="polite">
          {won ? `${name} won the Modulr Christmas giveaway` : "Revealing the winner"}
        </span>
        <NameTiles name={name} locked={locked} tick={tick} />
      </h2>
      {/* Kept in the layout from the start so nothing jumps when it appears. */}
      <div className={cn("mt-10", won ? "motion-safe:animate-rise" : "invisible")}>
        <p className="font-display text-2xl font-black sm:text-4xl">
          wins <span className="text-sunflower">{prize}</span>
        </p>
        <p className="mx-auto mt-4 max-w-md font-semibold text-white/90">
          Congratulations from all of us at Modulr. Thank you to everyone who entered, and Merry
          Christmas!
        </p>
        <div className="relative z-30 mt-8 flex flex-wrap justify-center gap-3">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex min-h-14 items-center gap-2 rounded-full border-[3px] border-ink bg-sunflower px-7 text-lg font-extrabold text-ink shadow-[0_5px_0_0_var(--color-ink)] transition-[translate,box-shadow] hover:-translate-y-0.5 active:translate-y-0.5 active:shadow-none"
          >
            <PartyPopper className="size-5" aria-hidden="true" />
            Congrats, {name.split(" ")[0]}!
          </button>
          <button
            type="button"
            onClick={onReplay}
            className="inline-flex min-h-14 items-center gap-2 rounded-full border-[3px] border-white px-6 font-extrabold text-white transition-colors hover:bg-white hover:text-ink motion-reduce:hidden"
          >
            <RotateCcw className="size-5" aria-hidden="true" />
            Play again
          </button>
        </div>
      </div>
    </div>
  );
}

/**
 * Announces the giveaway winner to everyone. The card keeps the name a secret until the visitor
 * plays the full-screen reveal; after that it shows the winner and can replay it.
 */
export function GiveawayWinner({
  giveawayId,
  name,
  prizeRupees,
}: {
  giveawayId: string;
  name: string;
  prizeRupees: number;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  const [run, setRun] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const prize = `₹${prizeRupees}`;
  const revealedKey = `modulr:giveaway-winner:${giveawayId}`;

  useEffect(() => {
    if (wasRevealed(revealedKey)) setRevealed(true);
  }, [revealedKey]);

  const handleWon = useCallback(() => {
    setRevealed(true);
    rememberRevealed(revealedKey);
  }, [revealedKey]);

  useEffect(() => {
    if (!open) return;
    const dialog = ref.current;
    if (dialog && !dialog.open) dialog.showModal();
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = "";
    };
  }, [open]);

  function close() {
    ref.current?.close();
    setOpen(false);
  }

  return (
    <>
      <section
        aria-labelledby="winner-heading"
        className="relative isolate flex flex-col items-center gap-5 overflow-hidden rounded-[1.75rem] border-[3px] border-line bg-sunflower p-5 text-center text-ink shadow-[0_6px_0_0_var(--line)] motion-safe:animate-rise sm:flex-row sm:p-6 sm:text-left"
      >
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 left-0 -z-10 w-1/3 bg-white/40 motion-safe:animate-shine"
        />
        <span aria-hidden="true" className="relative shrink-0">
          <span className="flex size-20 -rotate-6 items-center justify-center rounded-3xl border-[3px] border-line bg-red text-white shadow-[0_5px_0_0_var(--line)] motion-safe:animate-gift-wiggle">
            {revealed ? (
              <Trophy className="size-10" />
            ) : (
              <span className="font-display text-4xl font-black">?</span>
            )}
          </span>
          <Sparkles className="absolute -top-3 -right-4 size-6 text-white motion-safe:animate-twinkle" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="inline-flex -rotate-2 rounded-full border-[3px] border-line bg-white px-3 py-0.5 text-xs font-extrabold">
            {revealed ? "Christmas giveaway winner" : "Christmas giveaway"}
          </p>
          <h2 id="winner-heading" className="mt-2 text-3xl font-black sm:text-4xl">
            {revealed ? name : "We have a winner!"}
          </h2>
          <p className="mt-1 font-semibold text-ink/75">
            {revealed
              ? `Won ${prize} in our Christmas draw. Congratulations!`
              : `Someone just won ${prize}. Tap to find out who.`}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="inline-flex min-h-12 shrink-0 items-center gap-2 rounded-full border-[3px] border-line bg-cobalt px-6 font-extrabold text-white shadow-[0_4px_0_0_var(--line)] transition-[translate,box-shadow] hover:-translate-y-0.5 hover:shadow-[0_6px_0_0_var(--line)] active:translate-y-0.5 active:shadow-none"
        >
          <PartyPopper className="size-5" aria-hidden="true" />
          {revealed ? "Watch again" : "Reveal the winner"}
        </button>
      </section>

      <dialog
        ref={ref}
        aria-labelledby="winner-title"
        onClose={() => {
          // A late close event after a quick reopen must not shut the reveal again.
          if (!ref.current?.open) setOpen(false);
        }}
        className="m-0 h-dvh max-h-none w-screen max-w-none overflow-y-auto border-0 bg-ink p-0"
      >
        {open ? (
          <Reveal
            key={run}
            name={name}
            prize={prize}
            onWon={handleWon}
            onClose={close}
            onReplay={() => setRun((r) => r + 1)}
          />
        ) : null}
      </dialog>
    </>
  );
}
