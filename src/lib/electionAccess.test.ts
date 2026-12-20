import { describe, expect, it } from "vitest";
import { electionAccess } from "./electionAccess";
describe("scheduled elections", () => {
  it("keeps voting closed outside the election date", () => {
    expect(electionAccess({ phase: "voting_open", voting_date: "2026-12-16" }, "2026-12-17").votingOpen).toBe(false);
  });
  it("allows voting only when the committee opens the scheduled ballot", () => {
    expect(electionAccess({ phase: "voting_open", voting_date: "2026-12-16" }, "2026-12-16").votingOpen).toBe(true);
    expect(electionAccess({ phase: "closed", voting_date: "2026-12-16" }, "2026-12-16").votingOpen).toBe(false);
  });
  it("stops nominations when voting starts", () => {
    expect(electionAccess({ phase: "nominations_open", voting_date: "2026-12-16" }, "2026-12-16").nominationOpen).toBe(false);
  });
  it("does not call live tallies committee-published results", () => {
    expect(electionAccess({ phase: "voting_open", voting_date: "2026-12-16" }, "2026-12-16").resultsPublished).toBe(false);
  });
});
