import { describe, expect, it } from "vitest";
import {
  clampZoom,
  stepZoom,
  wheelSteps,
  WHEEL_STEP_PX,
  ZOOM_MAX,
  ZOOM_MAX_FULL,
  ZOOM_MIN,
  zoomPercent,
} from "./zoom";

describe("clampZoom / stepZoom", () => {
  it("keeps zoom in range", () => {
    expect(clampZoom(0.1)).toBe(ZOOM_MIN);
    expect(clampZoom(5)).toBe(ZOOM_MAX);
    expect(clampZoom(5, ZOOM_MAX_FULL)).toBe(ZOOM_MAX_FULL);
    expect(clampZoom(Number.NaN)).toBe(1);
  });

  it("steps by 25%", () => {
    expect(stepZoom(1, 1)).toBe(1.25);
    expect(stepZoom(1, -1)).toBe(0.75);
    expect(stepZoom(ZOOM_MAX, 1)).toBe(ZOOM_MAX);
    expect(stepZoom(ZOOM_MIN, -1)).toBe(ZOOM_MIN);
    expect(stepZoom(2, 1, ZOOM_MAX_FULL)).toBe(2.25);
  });

  it("formats a percentage", () => {
    expect(zoomPercent(1.25)).toBe("125%");
  });
});

describe("wheelSteps", () => {
  it("needs a full step of wheel distance and carries the rest", () => {
    expect(wheelSteps(0, -10)).toEqual({ steps: 0, carry: 10 });
    expect(wheelSteps(50, -20)).toEqual({ steps: 1, carry: 10 });
    expect(wheelSteps(0, WHEEL_STEP_PX * 2)).toEqual({ steps: -2, carry: 0 });
  });
});
