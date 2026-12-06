"use client";

import { Check, Gift, Heart, PartyPopper, Sparkles, X } from "lucide-react";
import { useActionState, useEffect, useRef, useState, type CSSProperties } from "react";
import { registerForGiveaway, type GiveawayState } from "@/lib/actions/giveaway";
import { cn } from "@/lib/utils";

const CONFETTI_COLORS = ["#ffc629", "#ff2e4d", "#1fd49e", "#5c73ff", "#ff5fa2", "#ff5b1f", "#fff"];

/** Pieces fly out in a ring from the box, then fall. Fixed values so server and client agree. */
const CONFETTI = Array.from({ length: 40 }, (_, i) => {
  const angle = ((i * 360) / 40 + ((i * 17) % 11)) * (Math.PI / 180);
  const distance = 150 + ((i * 53) % 130);
  return {
    dx: Math.round(Math.cos(angle) * distance),
    dy: Math.round(Math.sin(angle) * distance * 0.8 - 90),
    r: ((i * 97) % 720) - 360,
    color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
    round: i % 3 === 0,
    wide: i % 2 === 0,
    delay: (i % 5) * 30,
  };
});

/** A cartoon present drawn with boxes: body, lid and a bow. The lid can fly off. */
function Present({ className, lidClassName }: { className?: string; lidClassName?: string }) {
  return (
    <span aria-hidden="true" className={cn("relative block size-28", className)}>
      {/* Body */}
      <span className="absolute inset-x-[8%] top-[38%] bottom-0 overflow-hidden rounded-b-xl border-[3px] border-line bg-red shadow-[0_5px_0_0_var(--line)]">
        <span className="absolute inset-y-0 left-1/2 w-[22%] -translate-x-1/2 border-x-[3px] border-line bg-sunflower" />
        <span className="absolute top-0 left-0 h-full w-1/3 bg-white/15" />
      </span>
      {/* Lid with the bow */}
      <span className={cn("absolute inset-x-0 top-[22%] h-[20%] origin-bottom-left", lidClassName)}>
        <span className="absolute inset-0 overflow-hidden rounded-lg border-[3px] border-line bg-red">
          <span className="absolute inset-y-0 left-1/2 w-[19%] -translate-x-1/2 border-x-[3px] border-line bg-sunflower" />
        </span>
        <span className="absolute bottom-[85%] left-[18%] h-[150%] w-[34%] origin-bottom-right -rotate-[28deg] rounded-[50%_50%_10%_50%] border-[3px] border-line bg-sunflower" />
        <span className="absolute right-[18%] bottom-[85%] h-[150%] w-[34%] origin-bottom-left rotate-[28deg] rounded-[50%_50%_50%_10%] border-[3px] border-line bg-sunflower" />
        <span className="absolute bottom-[70%] left-1/2 size-[22%] -translate-x-1/2 rounded-full border-[3px] border-line bg-orange" />
      </span>
    </span>
  );
}

type Phase = "shaking" | "popping" | "revealed";

/**
 * The Christmas giveaway on the Home dashboard: a wiggling present that opens, with a shake,
 * a flying lid and confetti, into a message and a button to enter the ₹400 draw.
 */
export function GiveawayGift({
  registered,
  email,
  prizeRupees,
  closesLabel,
}: {
  registered: boolean;
  email: string | null;
  prizeRupees: number;
  closesLabel: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  const [phase, setPhase] = useState<Phase>("shaking");
  const [state, action, pending] = useActionState<GiveawayState, FormData>(registerForGiveaway, {
    registered,
    error: null,
  });
  const isIn = state.registered || registered;

  useEffect(() => {
    if (!open) return;
    const dialog = ref.current;
    if (dialog && !dialog.open) dialog.showModal();
    document.body.style.overflow = "hidden";

    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (still) {
      setPhase("revealed");
      return;
    }
    setPhase("shaking");
    const pop = window.setTimeout(() => setPhase("popping"), 1000);
    const reveal = window.setTimeout(() => setPhase("revealed"), 1450);
    return () => {
      window.clearTimeout(pop);
      window.clearTimeout(reveal);
      document.body.style.overflow = "";
    };
  }, [open]);

  function close() {
    ref.current?.close();
    // Update straight away: the dialog's own close event comes a moment later, and a quick
    // reopen in between would otherwise be lost.
    setOpen(false);
  }

  const prize = `₹${prizeRupees}`;

  return (
    <>
      <section
        aria-labelledby="giveaway-heading"
        className="relative isolate flex flex-col items-center gap-5 overflow-hidden rounded-[1.75rem] border-[3px] border-line bg-sunflower p-5 text-ink shadow-[0_6px_0_0_var(--line)] sm:flex-row sm:p-6 motion-safe:animate-rise"
      >
        {/* A strip of light sweeping across now and then. */}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 left-0 -z-10 w-1/3 bg-white/40 motion-safe:animate-shine"
        />
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label={isIn ? "Open your gift again" : "Open your gift"}
          className="relative shrink-0 rounded-2xl focus-visible:outline-offset-4"
        >
          <Present className="size-24 motion-safe:animate-gift-wiggle" />
          <Sparkles
            aria-hidden="true"
            className="absolute -top-2 -right-3 size-6 text-white motion-safe:animate-twinkle"
          />
          <Sparkles
            aria-hidden="true"
            className="absolute bottom-2 -left-4 size-5 text-red motion-safe:animate-twinkle [animation-delay:-0.9s]"
          />
        </button>
        <div className="min-w-0 flex-1 text-center sm:text-left">
          <p className="inline-flex -rotate-2 rounded-full border-[3px] border-line bg-white px-3 py-0.5 text-xs font-extrabold">
            Christmas giveaway
          </p>
          <h2 id="giveaway-heading" className="mt-2 text-2xl sm:text-3xl">
            {isIn ? "You're in the draw!" : "Psst… there's a gift for you"}
          </h2>
          <p className="mt-1 font-semibold text-ink/75">
            {isIn
              ? `Fingers crossed. We'll announce the ${prize} winner after ${closesLabel}.`
              : "Tap the present to unwrap it and see what's inside."}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="inline-flex min-h-12 shrink-0 items-center gap-2 rounded-full border-[3px] border-line bg-red px-6 font-extrabold text-white shadow-[0_4px_0_0_var(--line)] transition-[translate,box-shadow] hover:-translate-y-0.5 hover:shadow-[0_6px_0_0_var(--line)] active:translate-y-0.5 active:shadow-none"
        >
          <Gift className="size-5" aria-hidden="true" />
          {isIn ? "See your gift" : "Open your gift"}
        </button>
      </section>

      <dialog
        ref={ref}
        aria-labelledby="giveaway-title"
        onClose={() => {
          // A late close event after a quick reopen must not shut the gift again.
          if (ref.current?.open) return;
          document.body.style.overflow = "";
          setOpen(false);
        }}
        onClick={(event) => {
          if (event.target === event.currentTarget) close();
        }}
        className="m-auto w-[min(94vw,34rem)] overflow-visible rounded-[2rem] border-0 bg-transparent p-0 text-foreground backdrop:bg-ink/75"
      >
        {open ? (
          <div className="relative grid min-h-[28rem] place-items-center">
            {phase !== "revealed" ? (
              <div className="relative">
                <Present
                  className={cn(
                    "size-44",
                    phase === "shaking" && "motion-safe:animate-gift-shake",
                    phase === "popping" && "scale-110 transition-transform",
                  )}
                  lidClassName={phase === "popping" ? "motion-safe:animate-lid-off" : undefined}
                />
                <p className="mt-6 text-center font-display text-xl font-black text-white">
                  {phase === "shaking" ? "Unwrapping…" : "Ta-da!"}
                </p>
              </div>
            ) : null}

            {phase !== "shaking" ? (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute top-1/2 left-1/2 z-20"
              >
                {CONFETTI.map((c, i) => (
                  <span
                    key={i}
                    className={cn(
                      "absolute block border-2 border-line motion-safe:animate-confetti motion-reduce:hidden",
                      c.round
                        ? "size-3 rounded-full"
                        : c.wide
                          ? "h-2.5 w-4 rounded-sm"
                          : "h-4 w-2 rounded-sm",
                    )}
                    style={
                      {
                        background: c.color,
                        "--dx": `${c.dx}px`,
                        "--dy": `${c.dy}px`,
                        "--r": `${c.r}deg`,
                        animationDelay: `${c.delay}ms`,
                      } as CSSProperties
                    }
                  />
                ))}
              </div>
            ) : null}

            {phase === "revealed" ? (
              <div className="relative w-full overflow-hidden rounded-[2rem] border-[3px] border-line bg-background px-6 pt-10 pb-7 text-center shadow-[0_10px_0_0_var(--line)] motion-safe:animate-gift-burst sm:px-9">
                <button
                  type="button"
                  onClick={close}
                  aria-label="Close"
                  className="group absolute top-4 right-4 flex size-11 items-center justify-center rounded-full border-[3px] border-line bg-card shadow-[0_3px_0_0_var(--line)] transition-[translate,box-shadow] hover:-translate-y-0.5 active:translate-y-0.5 active:shadow-none"
                >
                  <X
                    className="size-5 transition-transform duration-300 group-hover:rotate-90"
                    aria-hidden="true"
                  />
                </button>
                <span className="mx-auto flex size-16 -rotate-6 items-center justify-center rounded-2xl border-[3px] border-line bg-sunflower shadow-[0_4px_0_0_var(--line)] motion-safe:animate-bob">
                  <PartyPopper className="size-8" aria-hidden="true" />
                </span>
                <p className="mt-5 text-sm font-extrabold tracking-wide text-red uppercase">
                  Ho ho ho! Santa left you a gift
                </p>
                <h2 id="giveaway-title" className="mt-2 text-3xl font-black sm:text-4xl">
                  Win{" "}
                  <span className="relative inline-block whitespace-nowrap">
                    <span
                      aria-hidden="true"
                      className="absolute inset-x-[-0.12em] bottom-[0.06em] -z-10 h-[0.45em] origin-left -rotate-1 rounded-md bg-sunflower motion-safe:animate-draw [animation-delay:300ms]"
                    />
                    {prize}
                  </span>{" "}
                  this Christmas
                </h2>
                <p className="mx-auto mt-4 max-w-sm text-muted-foreground">
                  One lucky Modulr student will win {prize}, just for being here. Register for the
                  draw and you could be the one. The winner will be announced after {closesLabel}.
                </p>
                <p className="mx-auto mt-3 flex max-w-sm items-start justify-center gap-2 rounded-2xl bg-pink/15 px-4 py-2.5 text-sm font-semibold text-ink dark:text-foreground">
                  <Heart
                    className="mt-0.5 size-4 shrink-0 fill-red text-red motion-safe:animate-twinkle"
                    aria-hidden="true"
                  />
                  <span>
                    Modulr has had an amazing run, and it&apos;s all because of you. This is our
                    little thank-you, because we love you too much.
                  </span>
                </p>
                <ul className="mt-5 flex flex-wrap justify-center gap-2 text-sm font-extrabold text-ink">
                  <li className="rounded-full border-[3px] border-line bg-mint px-3 py-1">
                    Free to enter
                  </li>
                  <li className="rounded-full border-[3px] border-line bg-pink px-3 py-1">
                    One entry each
                  </li>
                  <li className="rounded-full border-[3px] border-line bg-periwinkle px-3 py-1 text-white">
                    Register by {closesLabel}
                  </li>
                </ul>

                {isIn ? (
                  <div
                    role="status"
                    className="mt-7 rounded-2xl border-[3px] border-line bg-mint px-5 py-4 text-ink motion-safe:animate-pop"
                  >
                    <p className="flex items-center justify-center gap-2 font-display text-xl font-black">
                      <Check className="size-6" aria-hidden="true" />
                      You&apos;re in the draw!
                    </p>
                    <p className="mt-1 text-sm font-semibold">
                      Fingers crossed. We&apos;ll announce the winner after {closesLabel}
                      {email ? ` and write to ${email} if it's you.` : "."}
                    </p>
                  </div>
                ) : (
                  <form action={action} className="mt-7">
                    <button
                      type="submit"
                      disabled={pending}
                      className="inline-flex min-h-14 w-full items-center justify-center gap-2 rounded-full border-[3px] border-line bg-red px-8 text-lg font-extrabold text-white shadow-[0_5px_0_0_var(--line)] transition-[translate,box-shadow] hover:-translate-y-0.5 hover:shadow-[0_7px_0_0_var(--line)] active:translate-y-0.5 active:shadow-none disabled:opacity-70 sm:w-auto"
                    >
                      <Gift className="size-5" aria-hidden="true" />
                      {pending ? "Registering…" : "Register for the draw"}
                    </button>
                    {state.error ? (
                      <p role="alert" className="mt-3 text-sm font-bold text-destructive">
                        {state.error}
                      </p>
                    ) : null}
                    {email ? (
                      <p className="mt-3 text-xs text-muted-foreground">
                        If you win, we&apos;ll contact you at {email}.
                      </p>
                    ) : null}
                  </form>
                )}

                <button
                  type="button"
                  onClick={close}
                  className="mt-3 inline-flex min-h-11 items-center rounded-full px-5 text-sm font-bold text-muted-foreground underline underline-offset-4 hover:text-foreground"
                >
                  {isIn ? "Back to studying" : "Maybe later"}
                </button>
              </div>
            ) : null}
          </div>
        ) : null}
      </dialog>
    </>
  );
}
