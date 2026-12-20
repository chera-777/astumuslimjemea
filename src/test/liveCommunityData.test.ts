import { beforeEach, describe, expect, it, vi } from "vitest";
const { from, rpc } = vi.hoisted(() => ({ from: vi.fn(), rpc: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({ isSupabaseConfigured: true, supabase: { from, rpc } }));
vi.mock("@/integrations/supabase/untyped", () => ({ untypedSupabase: { from, rpc } }));
import { addElectionCandidate, castVerifiedVote, fetchElectionsWithCandidates, saveElection } from "@/lib/portalDataStore";
import { callingService } from "@/features/community/callingService";

function response(data: unknown, error: unknown = null) {
  const chain: Record<string, unknown> = {};
  for (const method of ["select", "eq", "order", "insert"]) chain[method] = vi.fn(() => chain);
  chain.then = (resolve: (r: unknown) => void) => resolve({ data, error });
  chain.single = vi.fn(async () => ({ data, error }));
  chain.limit = vi.fn(async () => ({ data, error }));
  return chain;
}
describe("live community data must not silently become sample data", () => {
  beforeEach(() => { from.mockReset(); rpc.mockReset(); localStorage.clear(); });
  it("shows no elections when the university has none", async () => {
    from.mockImplementation(() => response([]));
    expect(await fetchElectionsWithCandidates("real-university")).toEqual([]);
  });
  it("reports a failed election save instead of storing a local election", async () => {
    from.mockImplementation(() => response(null, new Error("Not authorised")));
    await expect(saveElection({ universityId: "real-university", sectorSlug: "main", title: "Main sector", division: "brothers", votingDate: "2026-12-16" })).rejects.toThrow("Not authorised");
    expect(localStorage.getItem("astu:elections")).toBeNull();
  });
  it("nominations start unverified and unshortlisted for committee review", async () => {
    const chain = response({ id: "candidate" }); from.mockReturnValue(chain);
    await addElectionCandidate({ electionId: "election", fullName: "Registered student", department: "Civil Engineering", manifesto: "Service experience" });
    expect(chain.insert).toHaveBeenCalledWith(expect.objectContaining({ verified_identity: false, is_shortlisted: false }));
  });
  it("does not report an accepted vote if the server rejected it", async () => {
    rpc.mockResolvedValue({ data: null, error: { message: "You already voted" } });
    expect(await castVerifiedVote({ electionId: "election", candidateId: "candidate" })).toEqual({ ok: false, error: "You already voted" });
  });
  it("shows an empty real call history, not sample calls", async () => {
    from.mockImplementation(() => response([]));
    expect(await callingService.listCallHistory({ currentUserId: "student", useBackend: true })).toEqual([]);
  });
  it("reports a history failure instead of reverting to sample calls", async () => {
    from.mockImplementation(() => response(null, new Error("History unavailable")));
    await expect(callingService.listCallHistory({ currentUserId: "student", useBackend: true })).rejects.toThrow("History unavailable");
  });
});
