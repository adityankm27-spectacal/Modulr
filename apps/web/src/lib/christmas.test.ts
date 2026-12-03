import { describe, expect, it } from "vitest";
import { daysUntilChristmas } from "./christmas";

describe("daysUntilChristmas", () => {
  it("counts the days left in December", () => {
    expect(daysUntilChristmas(new Date("2026-12-03T06:00:00Z"))).toBe(22);
  });

  it("is 0 on Christmas Day in India", () => {
    expect(daysUntilChristmas(new Date("2026-12-25T10:00:00Z"))).toBe(0);
    // 24 Dec 19:00 UTC is already 25 Dec 00:30 in India.
    expect(daysUntilChristmas(new Date("2026-12-24T19:00:00Z"))).toBe(0);
  });

  it("rolls over to next year after Christmas", () => {
    expect(daysUntilChristmas(new Date("2026-12-26T06:00:00Z"))).toBe(364);
  });
});
