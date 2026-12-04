import { describe, expect, it } from "vitest";
import { branchHasPyqs } from "./pyqs";

describe("branchHasPyqs", () => {
  it("is on for IT, AIDS and CS", () => {
    expect(branchHasPyqs("IT")).toBe(true);
    expect(branchHasPyqs("CS")).toBe(true);
    expect(branchHasPyqs("MECH")).toBe(false);
    expect(branchHasPyqs("AIDS")).toBe(true);
    expect(branchHasPyqs(null)).toBe(false);
    expect(branchHasPyqs(undefined)).toBe(false);
  });
});
