import { Trophy } from "lucide-react";
import type { CSSProperties } from "react";
import { FESTIVE_RED } from "@/components/festive/christmas";
import { cn } from "@/lib/utils";
import { progressMessage, type SubjectProgress } from "@/lib/module-progress";
import type { SubjectTone } from "@/lib/subject-style";
import { SUBJECT_TONE } from "./subject-visuals";

/** "3 of 6 modules done · 50%" with a bar, for a signed-in student on a subject's page. */
export function SubjectProgressBar({
  progress,
  tone = "sunflower",
  festive = false,
}: {
  progress: SubjectProgress;
  tone?: SubjectTone;
  /** Christmas theme: the bar is a candy cane. */
  festive?: boolean;
}) {
  const { done, total, percent } = progress;
  if (total === 0) return null;
  const { color } = SUBJECT_TONE[tone];
  const complete = done === total;

  return (
    <section
      aria-labelledby="progress-heading"
      style={{ "--tone": color } as CSSProperties}
      className="mt-8 rounded-3xl border-[3px] border-line bg-card p-5 shadow-[0_5px_0_0_var(--line)] motion-safe:animate-rise"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 id="progress-heading" className="flex items-center gap-2 text-lg">
          {complete ? <Trophy className="size-5 text-sunflower" aria-hidden="true" /> : null}
          Your progress
        </h2>
        <p className="text-sm font-bold">
          {done} of {total} {total === 1 ? "module" : "modules"} done ·{" "}
          <span className="font-display font-black">{percent}%</span>
        </p>
      </div>
      <div
        role="progressbar"
        aria-labelledby="progress-heading"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent}
        aria-valuetext={`${done} of ${total} modules done`}
        className="mt-3 h-5 overflow-hidden rounded-full border-[3px] border-line bg-muted"
      >
        <div
          className={cn(
            "h-full rounded-full transition-[width] duration-700 ease-out",
            percent > 0 && percent < 100 && "border-r-[3px] border-line",
          )}
          style={{
            width: `${percent}%`,
            background: festive
              ? `repeating-linear-gradient(-45deg, ${FESTIVE_RED} 0 8px, #fff 8px 16px)`
              : "var(--tone)",
          }}
        />
      </div>
      <p className="mt-2 text-sm text-muted-foreground">{progressMessage(progress)}</p>
    </section>
  );
}
