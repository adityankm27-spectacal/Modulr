"use client";

import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

/**
 * Santa peeking over the bottom edge of a banner. His eyes follow the pointer (or the last
 * tap on phones); tapping him makes him wave and say `message`.
 */
export function PeekingSanta({ message, className }: { message: string; className?: string }) {
  const ref = useRef<HTMLButtonElement>(null);
  const eyes = useRef<SVGGElement>(null);
  const [talking, setTalking] = useState(false);
  const [waves, setWaves] = useState(0);

  useEffect(() => {
    let frame = 0;
    function look(event: PointerEvent) {
      if (frame) return;
      const { clientX, clientY } = event;
      frame = requestAnimationFrame(() => {
        frame = 0;
        const box = ref.current?.getBoundingClientRect();
        if (!box || !eyes.current) return;
        const dx = clientX - (box.left + box.width / 2);
        const dy = clientY - (box.top + box.height * 0.55);
        const distance = Math.max(1, Math.hypot(dx, dy));
        eyes.current.style.transform = `translate(${((dx / distance) * 4).toFixed(1)}px, ${((dy / distance) * 3).toFixed(1)}px)`;
      });
    }
    window.addEventListener("pointermove", look, { passive: true });
    window.addEventListener("pointerdown", look, { passive: true });
    return () => {
      window.removeEventListener("pointermove", look);
      window.removeEventListener("pointerdown", look);
      cancelAnimationFrame(frame);
    };
  }, []);

  useEffect(() => {
    if (!talking) return;
    const timer = setTimeout(() => setTalking(false), 2600);
    return () => clearTimeout(timer);
  }, [talking, waves]);

  return (
    <div className={cn("pointer-events-none absolute right-4 bottom-0 sm:right-8", className)}>
      <p
        aria-live="polite"
        className={cn(
          "absolute right-[calc(100%+0.25rem)] bottom-12 w-max max-w-44 rounded-2xl border-[3px] border-[#111018] bg-white px-3 py-1.5 text-sm font-extrabold text-ink transition-[opacity,translate] duration-300 sm:bottom-16 sm:max-w-none",
          talking ? "opacity-100" : "translate-y-1 opacity-0",
        )}
      >
        {talking ? message : ""}
      </p>
      <button
        ref={ref}
        type="button"
        aria-label="Say hi to Santa"
        onClick={() => {
          setTalking(true);
          setWaves((n) => n + 1);
        }}
        className="group/santa pointer-events-auto relative -mb-5 block w-20 cursor-pointer rounded-full transition-transform duration-300 hover:-translate-y-1.5 focus-visible:-translate-y-1.5 focus-visible:outline-none sm:w-28"
      >
        <svg viewBox="0 0 120 112" aria-hidden="true" className="block w-full overflow-visible">
          <path
            d="M22 50 Q30 6 70 8 Q100 10 106 34 L112 44"
            fill="#C41E3A"
            stroke="#111018"
            strokeWidth="3"
          />
          <circle cx="112" cy="46" r="8" fill="#fff" stroke="#111018" strokeWidth="2.5" />
          <ellipse
            cx="62"
            cy="66"
            rx="38"
            ry="30"
            fill="#FFD9B8"
            stroke="#111018"
            strokeWidth="3"
          />
          <rect
            x="16"
            y="42"
            width="92"
            height="16"
            rx="8"
            fill="#fff"
            stroke="#111018"
            strokeWidth="3"
          />
          <g ref={eyes} className="transition-transform duration-150 ease-out">
            <circle cx="48" cy="70" r="5" fill="#111018" />
            <circle cx="76" cy="70" r="5" fill="#111018" />
          </g>
          <circle cx="62" cy="80" r="5" fill="#FF8A8A" stroke="#111018" strokeWidth="2" />
          <path
            d="M22 84 Q30 112 62 112 Q94 112 102 84 Q82 96 62 90 Q42 96 22 84Z"
            fill="#fff"
            stroke="#111018"
            strokeWidth="3"
          />
        </svg>
        {/* Mitten that waves when he's tapped. */}
        <svg
          key={waves}
          viewBox="0 0 30 30"
          aria-hidden="true"
          className={cn(
            "absolute bottom-7 -left-3 size-6 origin-[80%_90%] sm:bottom-9 sm:size-7",
            waves > 0 && "motion-safe:animate-wave",
          )}
        >
          <circle cx="15" cy="15" r="11" fill="#fff" stroke="#111018" strokeWidth="3" />
        </svg>
      </button>
    </div>
  );
}
