import test from "node:test";
import assert from "node:assert/strict";
import {
  buildAnnualStudentGroups,
  generateFairKhadimSchedule,
  listAllAmirSectors,
  resolveAmirSector,
  tallySectorElection,
} from "./portalWorkflows";

test("resolveAmirSector handles brothers and sisters sector routes cleanly", () => {
  const brothersQiraat = resolveAmirSector("qiraat");
  assert.equal(brothersQiraat.division, "brothers");
  assert.equal(brothersQiraat.headTitle, "Amir");
  assert.equal(brothersQiraat.title, "Qira'at Sector");

  const sistersFinancial = resolveAmirSector("financial-s");
  assert.equal(sistersFinancial.division, "sisters");
  assert.equal(sistersFinancial.headTitle, "Amirah");
  assert.equal(sistersFinancial.title, "Financial Sector");
  assert.equal(sistersFinancial.headName, "Amirah Maryam");

  const sistersQiraat = resolveAmirSector("qiraat-s");
  assert.equal(sistersQiraat.division, "sisters");
  assert.equal(sistersQiraat.headTitle, "Amirah");
  assert.equal(sistersQiraat.title, "Qira'at Sector");

  const brothersDawah = resolveAmirSector("dawah");
  assert.equal(brothersDawah.division, "brothers");
  assert.equal(brothersDawah.title, "Da'wah & Outreach Sector");

  const sistersTarbiyah = resolveAmirSector("tarbiyah-s");
  assert.equal(sistersTarbiyah.division, "sisters");
  assert.equal(sistersTarbiyah.headTitle, "Amirah");
  assert.equal(sistersTarbiyah.title, "Tarbiyah & Media Sector");

  assert.equal(listAllAmirSectors("brothers").length, 7);
  assert.equal(listAllAmirSectors("sisters").length, 7);
});

test("generateFairKhadimSchedule distributes shifts evenly without duplicate daily bookings", () => {
  const volunteers = [
    { id: "k1", user_id: "u1", university_id: "astu", period: "ramadan", is_approved: true, preferred_roles: ["food_serving"] },
    { id: "k2", user_id: "u2", university_id: "astu", period: "ramadan", is_approved: true, preferred_roles: ["drinks"] },
    { id: "k3", user_id: "u3", university_id: "astu", period: "ramadan", is_approved: true, preferred_roles: ["cleaning"] },
    { id: "k4", user_id: "u4", university_id: "astu", period: "ramadan", is_approved: false, preferred_roles: ["food_serving"] },
  ];

  const planned = generateFairKhadimSchedule({
    universityId: "astu",
    volunteers,
    startDate: "2026-03-10",
    daysCount: 3,
    roles: ["food_serving", "drinks"],
    mealType: "iftar",
    maxPerRolePerDay: 1,
    seed: 42,
  });

  // Unapproved volunteer k4 must never be scheduled
  assert.equal(planned.some((s) => s.khadim_id === "k4"), false);
  // 3 days * 2 roles * 1 per role = 6 shifts across 3 approved volunteers -> 2 each
  assert.equal(planned.length, 6);

  const counts = new Map<string, number>();
  const dayPairs = new Set<string>();
  for (const s of planned) {
    counts.set(s.khadim_id, (counts.get(s.khadim_id) ?? 0) + 1);
    const key = `${s.khadim_id}|${s.assigned_date}`;
    assert.equal(dayPairs.has(key), false);
    dayPairs.add(key);
  }
  assert.equal(counts.get("k1"), 2);
  assert.equal(counts.get("k2"), 2);
  assert.equal(counts.get("k3"), 2);
});

test("buildAnnualStudentGroups enforces 14-cap, gender segregation, senior roles, and familiar peers", () => {
  const students = Array.from({ length: 18 }, (_, i) => ({
    id: `s-${i + 1}`,
    full_name: `Student ${i + 1}`,
    gender: "male",
    university_id: "astu",
    department: i % 2 === 0 ? "Software Engineering" : "Electrical Engineering",
    batch_year: `${(i % 5) + 1}th Year`,
  }));
  // Add a female student that must be excluded from a brothers run
  students.push({
    id: "f-1",
    full_name: "Sister Amina",
    gender: "female",
    university_id: "astu",
    department: "Software Engineering",
    batch_year: "4th Year",
  });

  const groups = buildAnnualStudentGroups({
    universityId: "astu",
    gender: "male",
    students,
  });

  assert.equal(groups.length, 2);
  assert.equal(groups.every((g) => g.gender === "male"), true);
  assert.equal(groups.every((g) => g.members.length <= 14), true);
  assert.equal(groups[0].members.length + groups[1].members.length, 18);
  assert.equal(groups[0].members[0].role, "Amir");
  assert.equal(groups[0].members[1].role, "Naqeeb");
  assert.equal(groups[0].members[2].role, "Murshid");
  assert.equal(groups.every((g) => g.distinctYears >= 3), true);
  assert.equal(groups.every((g) => g.hasFamiliarPeerPair), true);
});

test("tallySectorElection calculates shares and flags unverified candidates", () => {
  const summary = tallySectorElection([
    { id: "c1", name: "Br. Ahmed", department: "SE", votes: 60, verifiedIdentity: true },
    { id: "c2", name: "Br. Yusuf", department: "EE", votes: 40, verifiedIdentity: false },
  ]);

  assert.equal(summary.totalVotes, 100);
  assert.equal(summary.leaderId, "c1");
  assert.equal(summary.unverifiedCandidates, 1);
  assert.equal(summary.rows[0].sharePercent, 60);
  assert.equal(summary.rows[1].sharePercent, 40);
});
