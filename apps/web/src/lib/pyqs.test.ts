import { describe, expect, it } from "vitest";
import { branchHasPyqs } from "./pyqs";

describe("branchHasPyqs", () => {
  it("is on for IT and AIDS only", () => {
    expect(branchHasPyqs("IT")).toBe(true);
    expect(branchHasPyqs("CS")).toBe(false);
    expect(branchHasPyqs("AIDS")).toBe(true);
    expect(branchHasPyqs(null)).toBe(false);
    expect(branchHasPyqs(undefined)).toBe(false);
  });
});
