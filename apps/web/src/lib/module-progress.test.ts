import { describe, expect, it } from "vitest";
import { progressMessage, subjectProgress } from "./module-progress";

describe("subjectProgress", () => {
  it("counts only this subject's modules", () => {
    const p = subjectProgress(["a", "b", "c", "d", "e", "f"], new Set(["a", "c", "e", "x"]));
    expect(p).toEqual({ done: 3, total: 6, percent: 50, left: 3 });
  });

  it("only reads 100% when everything is done", () => {
    expect(subjectProgress(["a", "b", "c"], new Set(["a", "b"])).percent).toBe(66);
    expect(subjectProgress(["a", "b", "c"], new Set(["a", "b", "c"])).percent).toBe(100);
  });

  it("handles a subject with no modules", () => {
    expect(subjectProgress([], new Set())).toEqual({ done: 0, total: 0, percent: 0, left: 0 });
  });
});

describe("progressMessage", () => {
  it("nudges by what is left", () => {
    expect(progressMessage(subjectProgress(["a", "b"], new Set()))).toMatch(/Mark a module/);
    expect(progressMessage(subjectProgress(["a", "b"], new Set(["a"])))).toBe(
      "Just one module to go.",
    );
    expect(progressMessage(subjectProgress(["a", "b", "c", "d"], new Set(["a"])))).toBe(
      "75% left. Keep going!",
    );
    expect(progressMessage(subjectProgress(["a"], new Set(["a"])))).toMatch(/Every module done/);
  });
});
