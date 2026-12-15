import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/integrations/supabase/client", () => ({
  isSupabaseConfigured: false,
  supabase: {
    from: vi.fn(),
    rpc: vi.fn(),
  },
}));

import {
  addElectionCandidate,
  castVerifiedVote,
  createAcademicProgram,
  createFinancialCampaign,
  createIslamicResource,
  createLedgerEntry,
  createPortalUnit,
  createWelfareItem,
  fetchAcademicPrograms,
  fetchElectionsWithCandidates,
  fetchFinancialData,
  fetchIslamicResources,
  fetchPortalNews,
  fetchPortalUnits,
  fetchWelfareItems,
  publishPortalNews,
  saveElection,
  saveSectorDirective,
  fetchSectorDirectives,
  submitSectorReport,
  fetchSectorReports,
  reviewSectorReport,
} from "@/lib/portalDataStore";

describe("Cross-portal live synchronization store", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it("syncs dynamic portal units created by General Amir", async () => {
    const res = await createPortalUnit({
      universityId: "astu",
      portalKind: "amir_sector",
      slug: "media",
      name: "Media & Dawah Sector",
      description: "Digital dawah & photography",
    });
    expect(res.ok).toBe(true);
    const units = await fetchPortalUnits("astu");
    expect(units.some((u) => u.slug === "media" && u.name === "Media & Dawah Sector")).toBe(true);
  });

  it("syncs directives and reports between General Amir, Sectors, and Oversight", async () => {
    await saveSectorDirective({
      universityId: "astu",
      sectorSlug: "qiraat",
      division: "brothers",
      title: "Launch Hifz bracket qualifiers",
      priority: "high",
      dueLabel: "Friday",
      assigneeName: "Amir Yusuf",
    });
    const dirs = await fetchSectorDirectives("astu", "qiraat");
    expect(dirs[0]?.title).toBe("Launch Hifz bracket qualifiers");

    const rep = await submitSectorReport({
      universityId: "astu",
      sectorSlug: "qiraat",
      division: "brothers",
      title: "Qira'at Weekly Audit",
      summary: "All circles met target attendance.",
      authorName: "Amir Yusuf",
    });
    await reviewSectorReport({ id: rep.id, status: "reviewed", notes: "Verified" });
    const reps = await fetchSectorReports("astu", "qiraat");
    expect(reps[0]?.review_status).toBe("reviewed");
    expect(reps[0]?.reviewer_notes).toBe("Verified");
  });

  it("syncs Sector publications (News, Academic, Qira'at, Financial, Social) directly to Student data loaders", async () => {
    await publishPortalNews({
      universityId: "astu",
      title: "Friday Seerah Gathering",
      summary: "Main Masjid after Maghrib",
      category: "Qira'at",
      isFeatured: true,
    });
    const news = await fetchPortalNews("astu");
    expect(news[0]?.title).toBe("Friday Seerah Gathering");

    await createAcademicProgram({
      universityId: "astu",
      kind: "tutoring",
      division: "brothers",
      title: "Signals & Systems Clinic",
      instructor: "Br. Dawud",
      subject: "Electrical Eng.",
      level_label: "Year 3",
      schedule_label: "Thu · 6 PM",
      location: "Block 510",
      spots_label: "12 open",
      pages_count: null,
      status: "active",
    });
    const academic = await fetchAcademicPrograms("astu");
    expect(academic[0]?.title).toBe("Signals & Systems Clinic");

    await createIslamicResource({
      universityId: "astu",
      kind: "challenge",
      division: "both",
      title: "Surah Al-Mulk 14-Day Streak",
      author_or_speaker: "Qira'at Sector",
      category: "Hifz",
      description: "Recite nightly",
      duration_or_pages: "14 days",
      xp_reward: 120,
      schedule_label: "Nightly",
      location: "Campus-wide",
      status: "active",
    });
    const resources = await fetchIslamicResources("astu");
    expect(resources[0]?.title).toBe("Surah Al-Mulk 14-Day Streak");

    await createFinancialCampaign({
      universityId: "astu",
      name: "Eid Clothing Drive",
      description: "Support orphaned & needy students",
      goalAmount: 25000,
      category: "general",
    });
    await createLedgerEntry({
      universityId: "astu",
      campaignSlug: "ramadan",
      entryType: "meal_card_aid",
      title: "5 Emergency Meal Cards",
      amount: 4000,
      notes: "Verified cases",
      division: "both",
    });
    const fin = await fetchFinancialData("astu");
    expect(fin.campaigns.some((c) => c.name === "Eid Clothing Drive")).toBe(true);
    expect(fin.ledger[0]?.title).toBe("5 Emergency Meal Cards");

    await createWelfareItem({
      universityId: "astu",
      kind: "lost_found",
      division: "sisters",
      title: "Found: Silver Watch",
      description: "Found in Library 2nd floor",
      location: "Library",
      schedule_label: "Today",
      status: "open",
    });
    const welfare = await fetchWelfareItems("astu");
    expect(welfare[0]?.title).toBe("Found: Silver Watch");
  });

  it("syncs Committee elections & enforces single-ballot voting in Student Governance", async () => {
    const el = await saveElection({
      universityId: "astu",
      sectorSlug: "social",
      title: "Social Sector Amir",
      division: "brothers",
      votingDate: "2026-04-25",
    });
    const cand = await addElectionCandidate({
      electionId: el.id,
      fullName: "Br. Zayd",
      department: "Civil Eng.",
      manifesto: "Student welfare first",
    });

    const firstVote = await castVerifiedVote({ electionId: el.id, candidateId: cand.id, userId: "student-1" });
    expect(firstVote.ok).toBe(true);

    const dupVote = await castVerifiedVote({ electionId: el.id, candidateId: cand.id, userId: "student-1" });
    expect(dupVote.ok).toBe(false);

    const all = await fetchElectionsWithCandidates("astu");
    const updated = all.find((x) => x.id === el.id);
    expect(updated?.candidates[0]?.vote_count).toBe(1);
  });
});
