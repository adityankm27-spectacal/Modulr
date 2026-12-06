import { describe, expect, it } from "vitest";
import { giveawayOpen } from "./giveaway";

describe("giveawayOpen", () => {
  it("is open before 18 December ends in India", () => {
    expect(giveawayOpen(new Date("2026-12-06T10:00:00Z"))).toBe(true);
    // 18 Dec 23:59 in India.
    expect(giveawayOpen(new Date("2026-12-18T18:29:00Z"))).toBe(true);
  });

  it("closes at midnight India time", () => {
    expect(giveawayOpen(new Date("2026-12-18T18:30:00Z"))).toBe(false);
    expect(giveawayOpen(new Date("2026-12-20T00:00:00Z"))).toBe(false);
  });
});
