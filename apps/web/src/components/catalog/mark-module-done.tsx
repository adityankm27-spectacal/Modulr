"use client";

import { Check, CircleCheck } from "lucide-react";
import { useOptimistic, useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { setModuleDone } from "@/lib/actions/module-progress";

/** Lets a student tick a module off; the subject page's progress bar counts these. */
export function MarkModuleDone({
  subjectId,
  moduleId,
  initialDone,
}: {
  subjectId: string;
  moduleId: string;
  initialDone: boolean;
}) {
  const [done, setDone] = useState(initialDone);
  const [shown, setShown] = useOptimistic(done);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function toggle() {
    const next = !done;
    setError(null);
    startTransition(async () => {
      setShown(next);
      const result = await setModuleDone({ subjectId, moduleId, done: next });
      if (result.ok) setDone(next);
      else setError(result.error);
    });
  }

  return (
    <div className="flex flex-col items-center gap-2 text-center">
      <Button
        variant="sunflower"
        className={shown ? "bg-mint" : undefined}
        onClick={toggle}
        disabled={pending}
        aria-pressed={shown}
      >
        {shown ? <CircleCheck aria-hidden="true" /> : <Check aria-hidden="true" />}
        {shown ? "Done! Tap to undo" : "Mark module as done"}
      </Button>
      {error ? (
        <p role="alert" className="text-sm font-bold text-danger-text">
          {error}
        </p>
      ) : null}
    </div>
  );
}
