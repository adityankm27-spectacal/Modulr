/** How far a student is through a subject, from the modules they have marked done. */
export interface SubjectProgress {
  done: number;
  total: number;
  percent: number;
  left: number;
}

export function subjectProgress(
  moduleIds: readonly string[],
  doneIds: ReadonlySet<string>,
): SubjectProgress {
  const total = moduleIds.length;
  const done = moduleIds.filter((id) => doneIds.has(id)).length;
  // Floor, so the bar only reads 100% once every module is done.
  const percent = total === 0 ? 0 : Math.floor((done / total) * 100);
  return { done, total, percent, left: total - done };
}

/** A short nudge under the bar. */
export function progressMessage({ done, total, percent, left }: SubjectProgress): string {
  if (total === 0) return "";
  if (left === 0) return "Every module done. Time to revise!";
  if (done === 0) return "Mark a module as done once you finish it.";
  if (left === 1) return "Just one module to go.";
  return `${100 - percent}% left. Keep going!`;
}
