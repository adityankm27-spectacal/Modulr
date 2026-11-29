import { describe, expect, it } from "vitest";
import {
  clampRatio,
  parseSplit,
  ratioAt,
  SPLIT_DEFAULT_RATIO,
  SPLIT_MAX_RATIO,
  SPLIT_MIN_RATIO,
  withSplit,
} from "./split-view";

describe("parseSplit", () => {
  it("is on only for split=1", () => {
    expect(parseSplit("1")).toBe(true);
    expect(parseSplit(["1", "0"])).toBe(true);
    expect(parseSplit("true")).toBe(false);
    expect(parseSplit("0")).toBe(false);
    expect(parseSplit(undefined)).toBe(false);
  });
});

describe("clampRatio / ratioAt", () => {
  it("keeps both panes usable", () => {
    expect(clampRatio(0.05)).toBe(SPLIT_MIN_RATIO);
    expect(clampRatio(0.99)).toBe(SPLIT_MAX_RATIO);
    expect(clampRatio(0.6)).toBe(0.6);
    expect(clampRatio(Number.NaN)).toBe(SPLIT_DEFAULT_RATIO);
  });

  it("maps a pointer position to the notes pane's share", () => {
    expect(ratioAt(600, 100, 1000)).toBe(0.5);
    expect(ratioAt(0, 100, 1000)).toBe(SPLIT_MIN_RATIO);
    expect(ratioAt(500, 0, 0)).toBe(SPLIT_DEFAULT_RATIO);
  });
});

describe("withSplit", () => {
  it("adds and removes split while keeping other params", () => {
    expect(withSplit("/subjects/a/modules/5?tab=notes", true)).toBe(
      "/subjects/a/modules/5?tab=notes&split=1",
    );
    expect(withSplit("/subjects/a/modules/5?tab=notes&split=1&s=x", false)).toBe(
      "/subjects/a/modules/5?tab=notes&s=x",
    );
    expect(withSplit("/m?split=1", false)).toBe("/m");
  });
});
