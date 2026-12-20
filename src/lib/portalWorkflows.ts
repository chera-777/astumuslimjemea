export type GenderDivision = "brothers" | "sisters";

export type AmirSectorKey =
  | "main"
  | "qiraat"
  | "academic"
  | "financial"
  | "social"
  | "dawah"
  | "tarbiyah";

export interface SectorTaskItem {
  id: string;
  title: string;
  status: "pending" | "in-progress" | "completed";
  priority: "high" | "medium" | "low";
  due: string;
  assignee: string;
}

export interface SectorProgramItem {
  id: string;
  title: string;
  schedule: string;
  location: string;
  metricLabel: string;
  metricValue: string;
  status: "active" | "upcoming" | "completed";
}

export interface SectorMemberItem {
  id: string;
  name: string;
  role: string;
  department: string;
  year: string;
  status: "active" | "on-leave";
}

export interface SectorReportItem {
  id: string;
  title: string;
  date: string;
  summary: string;
  author: string;
}

export interface AmirSectorDefinition {
  key: AmirSectorKey;
  slug: string;
  division: GenderDivision;
  title: string;
  divisionTitle: string;
  headTitle: string;
  headName: string;
  description: string;
  accentGradient: string;
  focusAreas: string[];
  tasks: SectorTaskItem[];
  programs: SectorProgramItem[];
  members: SectorMemberItem[];
  reports: SectorReportItem[];
  kpis: { label: string; value: string; hint: string }[];
}

const BROTHERS_SECTORS: Record<AmirSectorKey, Omit<AmirSectorDefinition, "slug" | "division" | "divisionTitle">> = {
  main: {
    key: "main",
    title: "Main Sector",
    headTitle: "Amir",
    headName: "Amir Ahmed",
    description: "Overall leadership, strategic coordination across sectors, university liaison, and community vision.",
    accentGradient: "gradient-teal",
    focusAreas: ["Inter-sector coordination", "University administration liaison", "Annual strategic roadmap"],
    kpis: [
      { label: "Active Sectors", value: "5", hint: "Brothers & Sisters synced" },
      { label: "Pending Directives", value: "3", hint: "This week" },
      { label: "Campus Chapters", value: "4", hint: "Cross-university links" },
      { label: "Council Attendance", value: "94%", hint: "Monthly average" },
    ],
    tasks: [
      { id: "m-b-1", title: "Review quarterly goals across all 5 sectors", status: "in-progress", priority: "high", due: "This Friday", assignee: "Amir Ahmed" },
      { id: "m-b-2", title: "Coordinate joint Brothers & Sisters Shura briefing", status: "pending", priority: "high", due: "Next Monday", assignee: "Br. Hassan" },
      { id: "m-b-3", title: "Submit semester room allocation request to ASTU", status: "completed", priority: "medium", due: "Completed", assignee: "Br. Yusuf" },
      { id: "m-b-4", title: "Finalize cross-university partnership charter", status: "pending", priority: "medium", due: "End of month", assignee: "Amir Ahmed" },
    ],
    programs: [
      { id: "mp-b-1", title: "Weekly Amir Council Sync", schedule: "Thursdays · 7:30 PM", location: "Main Masjid Conference Room", metricLabel: "Participants", metricValue: "10 sector leads", status: "active" },
      { id: "mp-b-2", title: "ASTU Student Union Liaison", schedule: "Bi-weekly Tuesday · 2:00 PM", location: "Admin Block 104", metricLabel: "Open Motions", metricValue: "2 proposals", status: "upcoming" },
    ],
    members: [
      { id: "mm-b-1", name: "Amir Ahmed", role: "Main Amir", department: "Electrical Engineering", year: "5th Year", status: "active" },
      { id: "mm-b-2", name: "Br. Hassan", role: "Deputy Amir", department: "Software Engineering", year: "4th Year", status: "active" },
      { id: "mm-b-3", name: "Br. Yusuf", role: "General Secretary", department: "Civil Engineering", year: "4th Year", status: "active" },
    ],
    reports: [
      { id: "mr-b-1", title: "Q1 Executive Leadership Summary", date: "March 2026", summary: "Consolidated KPI review across Main, Qira'at, Academic, Financial, and Social initiatives.", author: "Amir Ahmed" },
      { id: "mr-b-2", title: "Inter-University Collaboration Brief", date: "February 2026", summary: "Active exchange channels established with AAU, Haramaya, and Jimma Jemeas.", author: "Br. Yusuf" },
    ],
  },
  qiraat: {
    key: "qiraat",
    title: "Qira'at Sector",
    headTitle: "Amir",
    headName: "Amir Yusuf",
    description: "Qur'an recitation halaqas, tajweed mastery classes, hifz competitions, and Zikr challenge oversight.",
    accentGradient: "gradient-green",
    focusAreas: ["Tajweed & Makharij classes", "Annual Hifz competition", "Zikr & Tilawah leaderboards"],
    kpis: [
      { label: "Halaqa Circles", value: "14", hint: "Weekly brothers circles" },
      { label: "Hifz Entrants", value: "68", hint: "Verified participants" },
      { label: "Tajweed Coaches", value: "9", hint: "Senior reciters" },
      { label: "Zikr Streak Avg", value: "11d", hint: "Campus active avg" },
    ],
    tasks: [
      { id: "q-b-1", title: "Publish bracket pairings for Juz Amma & Tabarak Hifz track", status: "in-progress", priority: "high", due: "Friday", assignee: "Amir Yusuf" },
      { id: "q-b-2", title: "Assign freshman Tajweed coaches to Dorm Block 506", status: "completed", priority: "medium", due: "Completed", assignee: "Br. Bilal" },
      { id: "q-b-3", title: "Update weekly Zikr detector challenge milestone rewards", status: "pending", priority: "medium", due: "Sunday", assignee: "Br. Salim" },
    ],
    programs: [
      { id: "qp-b-1", title: "Fajr Qur'an Correction Circle", schedule: "Daily · After Fajr", location: "ASTU Mosque Wing A", metricLabel: "Attendance", metricValue: "42 students", status: "active" },
      { id: "qp-b-2", title: "Annual Campus Hifz Qualifier", schedule: "Saturday · 9:00 AM", location: "Auditorium B", metricLabel: "Judges", metricValue: "4 Ustazs", status: "upcoming" },
    ],
    members: [
      { id: "qm-b-1", name: "Amir Yusuf", role: "Qira'at Amir", department: "Mechanical Engineering", year: "5th Year", status: "active" },
      { id: "qm-b-2", name: "Br. Bilal", role: "Tajweed Lead", department: "Applied Physics", year: "4th Year", status: "active" },
      { id: "qm-b-3", name: "Br. Salim", role: "Hifz Coordinator", department: "Software Engineering", year: "3rd Year", status: "active" },
    ],
    reports: [
      { id: "qr-b-1", title: "Hifz Progress & Juz Completion Audit", date: "March 2026", summary: "68 active reciters tracked; average progress rose 18% this month.", author: "Amir Yusuf" },
      { id: "qr-b-2", title: "Tajweed Attendance Tracker", date: "February 2026", summary: "Evening tajweed attendance across freshman blocks.", author: "Br. Bilal" },
    ],
  },
  academic: {
    key: "academic",
    title: "Academic Sector",
    headTitle: "Amir",
    headName: "Amir Ibrahim",
    description: "Senior-freshman tutoring schedules, study circles, exam readiness alerts, and academic mentoring.",
    accentGradient: "gradient-blue",
    focusAreas: ["Senior-freshman tutoring", "Past exam archive & labs", "Midterm & final countdowns"],
    kpis: [
      { label: "Active Tutors", value: "26", hint: "3rd–5th year mentors" },
      { label: "Freshmen Paired", value: "118", hint: "Across 8 departments" },
      { label: "Weekly Sessions", value: "19", hint: "Math, CS, Physics, Eng" },
      { label: "Library Kits", value: "44", hint: "Digital course packs" },
    ],
    tasks: [
      { id: "a-b-1", title: "Finalize Applied Mathematics II freshman tutorial rooms", status: "in-progress", priority: "high", due: "Wednesday", assignee: "Amir Ibrahim" },
      { id: "a-b-2", title: "Upload Spring midterm past-paper bundles to Resources", status: "completed", priority: "medium", due: "Completed", assignee: "Br. Mustafa" },
      { id: "a-b-3", title: "Schedule Python & Data Structures lab prep clinic", status: "pending", priority: "high", due: "Next Tuesday", assignee: "Br. Ali" },
    ],
    programs: [
      { id: "ap-b-1", title: "Freshman Calculus & Physics Clinic", schedule: "Mon / Wed · 6:00 PM", location: "Block 513 Hall 2", metricLabel: "Enrolled", metricValue: "64 students", status: "active" },
      { id: "ap-b-2", title: "CV & Internship Prep Workshop", schedule: "Next Thursday · 4:00 PM", location: "Engineering Seminar Room", metricLabel: "Mentors", metricValue: "5 seniors", status: "upcoming" },
    ],
    members: [
      { id: "am-b-1", name: "Amir Ibrahim", role: "Academic Amir", department: "Computer Science", year: "5th Year", status: "active" },
      { id: "am-b-2", name: "Br. Mustafa", role: "Tutoring Lead", department: "Electrical Engineering", year: "4th Year", status: "active" },
      { id: "am-b-3", name: "Br. Ali", role: "Mentoring Coordinator", department: "Chemical Engineering", year: "4th Year", status: "active" },
    ],
    reports: [
      { id: "ar-b-1", title: "Tutoring Impact & GPA Uplift Report", date: "March 2026", summary: "Freshman mentee cohorts improved quiz averages by +14%.", author: "Amir Ibrahim" },
      { id: "ar-b-2", title: "Digital Library Usage Summary", date: "February 2026", summary: "Over 420 downloads of curated lecture notes.", author: "Br. Mustafa" },
    ],
  },
  financial: {
    key: "financial",
    title: "Financial Sector",
    headTitle: "Amir",
    headName: "Amir Omar",
    description: "Donations, sadaqah programs, student scholarships, non-café meal funding, and public transparency.",
    accentGradient: "gradient-gold",
    focusAreas: ["Sadaqah & Zakat campaigns", "Meal card emergency fund", "Quarterly audit ledger"],
    kpis: [
      { label: "Sadaqah Raised", value: "78,450 ETB", hint: "78% of term goal" },
      { label: "Meal Cards Funded", value: "36", hint: "Need-based grants" },
      { label: "Scholarships", value: "12", hint: "Disbursed this term" },
      { label: "Audit Status", value: "Verified", hint: "Committee signed off" },
    ],
    tasks: [
      { id: "f-b-1", title: "Publish Q1 itemized income & disbursement statement", status: "completed", priority: "high", due: "Completed", assignee: "Amir Omar" },
      { id: "f-b-2", title: "Verify non-café Ramadan meal card subsidy applicants", status: "in-progress", priority: "high", due: "Thursday", assignee: "Br. Khalid" },
      { id: "f-b-3", title: "Reconcile masjid maintenance pledges with bank receipt log", status: "pending", priority: "medium", due: "Monday", assignee: "Br. Anas" },
    ],
    programs: [
      { id: "fp-b-1", title: "Ramadan Meal Card Equity Fund", schedule: "Ongoing · Term 2026", location: "Financial Aid Desk", metricLabel: "Allocated", metricValue: "45,000 ETB", status: "active" },
      { id: "fp-b-2", title: "Monthly Open Ledger Briefing", schedule: "First Sunday · 5:00 PM", location: "Jemea Transparency Board", metricLabel: "Receipts", metricValue: "100% logged", status: "active" },
    ],
    members: [
      { id: "fm-b-1", name: "Amir Omar", role: "Financial Amir", department: "Business & Economics", year: "5th Year", status: "active" },
      { id: "fm-b-2", name: "Br. Khalid", role: "Treasurer", department: "Accounting & Finance", year: "4th Year", status: "active" },
      { id: "fm-b-3", name: "Br. Anas", role: "Internal Auditor", department: "Software Engineering", year: "4th Year", status: "active" },
    ],
    reports: [
      { id: "fr-b-1", title: "Q1 Financial Transparency Statement", date: "March 2026", summary: "Full breakdown of Sadaqah inflows, Iftar expenses, and student welfare transfers.", author: "Amir Omar" },
      { id: "fr-b-2", title: "Scholarship Allocation Ledger", date: "February 2026", summary: "12 stipends verified and disbursed.", author: "Br. Khalid" },
    ],
  },
  social: {
    key: "social",
    title: "Social Sector",
    headTitle: "Amir",
    headName: "Amir Hamza",
    description: "Halal community events, student welfare check-ins, lost-and-found recovery, and freshman onboarding.",
    accentGradient: "gradient-pink",
    focusAreas: ["Student welfare & housing", "Lost-and-found recovery", "Halal brotherhood retreats"],
    kpis: [
      { label: "Welfare Check-ins", value: "52", hint: "Completed this term" },
      { label: "Items Recovered", value: "19", hint: "Lost & Found desk" },
      { label: "Planned Events", value: "4", hint: "This semester" },
      { label: "Peer Mentors", value: "16", hint: "Dorm coordinators" },
    ],
    tasks: [
      { id: "s-b-1", title: "Coordinate weekend campus brotherhood & sports afternoon", status: "in-progress", priority: "high", due: "Saturday", assignee: "Amir Hamza" },
      { id: "s-b-2", title: "Match recovered student IDs & calculators in Lost & Found", status: "completed", priority: "medium", due: "Completed", assignee: "Br. Zayd" },
      { id: "s-b-3", title: "Check in on freshman dorm transfers & clinic support", status: "pending", priority: "high", due: "Tomorrow", assignee: "Br. Luqman" },
    ],
    programs: [
      { id: "sp-b-1", title: "Campus Lost & Found Desk", schedule: "Daily · 12:30–1:30 PM", location: "Masjid Courtyard", metricLabel: "Returned", metricValue: "19 items", status: "active" },
      { id: "sp-b-2", title: "Mental Well-Being Peer Listening", schedule: "Wednesdays · 5:00 PM", location: "Student Welfare Lounge", metricLabel: "Mentors", metricValue: "6 trained peers", status: "active" },
    ],
    members: [
      { id: "sm-b-1", name: "Amir Hamza", role: "Social Amir", department: "Architecture", year: "5th Year", status: "active" },
      { id: "sm-b-2", name: "Br. Zayd", role: "Events Lead", department: "Civil Engineering", year: "3rd Year", status: "active" },
      { id: "sm-b-3", name: "Br. Luqman", role: "Welfare Officer", department: "Water Engineering", year: "4th Year", status: "active" },
    ],
    reports: [
      { id: "sr-b-1", title: "Freshman Onboarding & Welfare Summary", date: "March 2026", summary: "100% of incoming verified brothers assigned to 14-member support groups.", author: "Amir Hamza" },
      { id: "sr-b-2", title: "Lost & Found Recovery Log", date: "February 2026", summary: "19 of 22 reported items reunited with owners.", author: "Br. Zayd" },
    ],
  },
  dawah: {
    key: "dawah",
    title: "Da'wah & Outreach Sector",
    headTitle: "Amir",
    headName: "Amir Tariq",
    description: "Campus da'wah campaigns, new-Muslim care, mosque halqas, Friday reminder briefs, and inter-campus outreach.",
    accentGradient: "gradient-teal",
    focusAreas: ["Campus Da'wah & Mosque Halqas", "Inter-university Islamic outreach", "New-student welcoming packs"],
    kpis: [
      { label: "Outreach Circles", value: "9", hint: "Weekly campus halqas" },
      { label: "Booklets Shared", value: "210", hint: "Spring term" },
      { label: "Visiting Scholars", value: "4", hint: "Invited speakers" },
      { label: "Dorm Coverage", value: "100%", hint: "Freshman blocks reached" },
    ],
    tasks: [
      { id: "d-b-1", title: "Organize Friday Khutbah reflection circle in Block 506", status: "in-progress", priority: "high", due: "Friday", assignee: "Amir Tariq" },
      { id: "d-b-2", title: "Prepare Ramadan Da'wah welcome cards for new students", status: "pending", priority: "medium", due: "Next Monday", assignee: "Br. Yunus" },
    ],
    programs: [
      { id: "dp-b-1", title: "Weekly Seerah & Character Halqa", schedule: "Tuesdays · After Maghrib", location: "ASTU Mosque Wing B", metricLabel: "Attendees", metricValue: "55 students", status: "active" },
      { id: "dp-b-2", title: "Inter-Campus Youth Da'wah Exchange", schedule: "Monthly Saturday · 2:00 PM", location: "Main Seminar Hall", metricLabel: "Chapters", metricValue: "5 campuses", status: "upcoming" },
    ],
    members: [
      { id: "dm-b-1", name: "Amir Tariq", role: "Da'wah Amir", department: "Electrical Engineering", year: "5th Year", status: "active" },
      { id: "dm-b-2", name: "Br. Yunus", role: "Outreach Coordinator", department: "Mechanical Engineering", year: "4th Year", status: "active" },
    ],
    reports: [
      { id: "dr-b-1", title: "Spring Da'wah & Mosque Circle Report", date: "March 2026", summary: "Nine weekly open circles hosted across campus wings with steady freshman participation.", author: "Amir Tariq" },
    ],
  },
  tarbiyah: {
    key: "tarbiyah",
    title: "Tarbiyah & Media Sector",
    headTitle: "Amir",
    headName: "Amir Ridwan",
    description: "Character mentoring circles, Islamic campus media, leadership ethics workshops, and digital publication standards.",
    accentGradient: "gradient-blue",
    focusAreas: ["Murabbi character mentoring", "Campus media & newsletters", "Digital ethics & leadership"],
    kpis: [
      { label: "Tarbiyah Circles", value: "16", hint: "Active mentoring groups" },
      { label: "Media Releases", value: "24", hint: "Articles & visual briefs" },
      { label: "Murabbis", value: "18", hint: "Trained senior mentors" },
      { label: "Workshop Avg", value: "88%", hint: "Cohort completion" },
    ],
    tasks: [
      { id: "t-b-1", title: "Release monthly Al-Bayan campus newsletter", status: "in-progress", priority: "high", due: "Thursday", assignee: "Amir Ridwan" },
      { id: "t-b-2", title: "Host Murabbi training seminar for 3rd-year group leaders", status: "pending", priority: "medium", due: "Next Saturday", assignee: "Br. Muaz" },
    ],
    programs: [
      { id: "tp-b-1", title: "Murabbi Ethics & Character Lab", schedule: "Sundays · 4:30 PM", location: "Jemea Resource Room", metricLabel: "Mentors", metricValue: "18 Murabbis", status: "active" },
      { id: "tp-b-2", title: "Islamic Campus Media Studio", schedule: "Wednesdays · 6:00 PM", location: "Media Desk", metricLabel: "Outputs", metricValue: "Weekly digest", status: "active" },
    ],
    members: [
      { id: "tm-b-1", name: "Amir Ridwan", role: "Tarbiyah Amir", department: "Software Engineering", year: "5th Year", status: "active" },
      { id: "tm-b-2", name: "Br. Muaz", role: "Media Editor", department: "Architecture", year: "4th Year", status: "active" },
    ],
    reports: [
      { id: "tr-b-1", title: "Murabbi Mentorship & Media Audit", date: "March 2026", summary: "All 14-student groups paired with weekly tarbiyah prompts and verified publications.", author: "Amir Ridwan" },
    ],
  },
};

const SISTERS_OVERLAYS: Record<
  AmirSectorKey,
  {
    headName: string;
    description: string;
    members: SectorMemberItem[];
    tasks: SectorTaskItem[];
    kpis: { label: string; value: string; hint: string }[];
  }
> = {
  main: {
    headName: "Amirah Fatima",
    description: "Overall sisters' leadership, halal privacy stewardship, inter-sector alignment, and community vision.",
    members: [
      { id: "mm-s-1", name: "Amirah Fatima", role: "Main Amirah", department: "Software Engineering", year: "5th Year", status: "active" },
      { id: "mm-s-2", name: "Sr. Halima", role: "Deputy Amirah", department: "Architecture", year: "4th Year", status: "active" },
      { id: "mm-s-3", name: "Sr. Sumaya", role: "Council Secretary", department: "Chemical Engineering", year: "4th Year", status: "active" },
    ],
    tasks: [
      { id: "m-s-1", title: "Review sisters' sector milestones & privacy safeguards", status: "in-progress", priority: "high", due: "This Friday", assignee: "Amirah Fatima" },
      { id: "m-s-2", title: "Coordinate sisters-only masjid hall hours with campus admin", status: "completed", priority: "high", due: "Completed", assignee: "Sr. Sumaya" },
      { id: "m-s-3", title: "Verify Murshida allocations for new 14-sister groups", status: "pending", priority: "medium", due: "Next Tuesday", assignee: "Sr. Halima" },
    ],
    kpis: [
      { label: "Sisters Sectors", value: "5", hint: "Parallel governance" },
      { label: "Sisters Groups", value: "12", hint: "Max 14 per circle" },
      { label: "Murshidas Active", value: "18", hint: "Verified mentors" },
      { label: "Privacy Status", value: "Enforced", hint: "Halal boundaries" },
    ],
  },
  qiraat: {
    headName: "Amirah Khadija",
    description: "Sisters' Qur'an memorization circles, tajweed coaching, and spiritual habit challenges.",
    members: [
      { id: "qm-s-1", name: "Amirah Khadija", role: "Qira'at Amirah", department: "Applied Biology", year: "5th Year", status: "active" },
      { id: "qm-s-2", name: "Sr. Hafsa", role: "Tajweed Coach", department: "Materials Engineering", year: "4th Year", status: "active" },
      { id: "qm-s-3", name: "Sr. Ruqayya", role: "Hifz Coordinator", department: "Computer Science", year: "3rd Year", status: "active" },
    ],
    tasks: [
      { id: "q-s-1", title: "Schedule sisters' weekly Tajweed & Makharij correction session", status: "in-progress", priority: "high", due: "Thursday", assignee: "Amirah Khadija" },
      { id: "q-s-2", title: "Review sisters' Hifz track submissions", status: "completed", priority: "medium", due: "Completed", assignee: "Sr. Ruqayya" },
    ],
    kpis: [
      { label: "Sisters Halaqas", value: "11", hint: "Dorm & Masjid circles" },
      { label: "Hifz Entrants", value: "54", hint: "Active sisters" },
      { label: "Tajweed Coaches", value: "8", hint: "Senior sisters" },
      { label: "Weekly Completion", value: "91%", hint: "Circle target" },
    ],
  },
  academic: {
    headName: "Amirah Aisha",
    description: "Sisters' peer tutoring pairs, exam clinics, department study tables, and mentorship.",
    members: [
      { id: "am-s-1", name: "Amirah Aisha", role: "Academic Amirah", department: "Computer Science", year: "5th Year", status: "active" },
      { id: "am-s-2", name: "Sr. Zainab", role: "Tutoring Coordinator", department: "Mechanical Engineering", year: "4th Year", status: "active" },
      { id: "am-s-3", name: "Sr. Mariam", role: "Freshman Mentor Lead", department: "Electrical Engineering", year: "4th Year", status: "active" },
    ],
    tasks: [
      { id: "a-s-1", title: "Match 1st-year sisters with senior engineering mentors", status: "in-progress", priority: "high", due: "Friday", assignee: "Amirah Aisha" },
      { id: "a-s-2", title: "Reserve quiet evening study wing in Sisters Dormitory", status: "completed", priority: "medium", due: "Completed", assignee: "Sr. Zainab" },
    ],
    kpis: [
      { label: "Sisters Tutors", value: "21", hint: "3rd–5th year mentors" },
      { label: "Freshmen Paired", value: "84", hint: "Across STEM majors" },
      { label: "Weekly Clinics", value: "12", hint: "Sisters study halls" },
      { label: "Study Guides", value: "38", hint: "Shared in portal" },
    ],
  },
  financial: {
    headName: "Amirah Maryam",
    description: "Sisters' charity drives, confidential scholarship disbursements, and meal card support.",
    members: [
      { id: "fm-s-1", name: "Amirah Maryam", role: "Financial Amirah", department: "Economics", year: "4th Year", status: "active" },
      { id: "fm-s-2", name: "Sr. Asma", role: "Treasurer", department: "Accounting", year: "4th Year", status: "active" },
      { id: "fm-s-3", name: "Sr. Nusaybah", role: "Welfare Auditor", department: "Software Engineering", year: "3rd Year", status: "active" },
    ],
    tasks: [
      { id: "f-s-1", title: "Process confidential sisters' meal card & book stipends", status: "in-progress", priority: "high", due: "Friday", assignee: "Amirah Maryam" },
      { id: "f-s-2", title: "Reconcile sisters' Sadaqah bake-sale proceeds", status: "completed", priority: "medium", due: "Completed", assignee: "Sr. Asma" },
    ],
    kpis: [
      { label: "Welfare Aid", value: "31,200 ETB", hint: "Disbursed privately" },
      { label: "Meal Support", value: "19", hint: "Active recipients" },
      { label: "Audit Trail", value: "100%", hint: "Receipts verified" },
      { label: "Donors", value: "64", hint: "Sisters & alumni" },
    ],
  },
  social: {
    headName: "Amirah Safiya",
    description: "Sisters-only halal social gatherings, mental well-being support, and dormitory welfare.",
    members: [
      { id: "sm-s-1", name: "Amirah Safiya", role: "Social Amirah", department: "Water Resources", year: "5th Year", status: "active" },
      { id: "sm-s-2", name: "Sr. Ummu Kulthum", role: "Events Lead", department: "Civil Engineering", year: "3rd Year", status: "active" },
      { id: "sm-s-3", name: "Sr. Sarah", role: "Welfare Mentor", department: "Applied Chemistry", year: "4th Year", status: "active" },
    ],
    tasks: [
      { id: "s-s-1", title: "Organize sisters-only Eid welcome & freshman tea", status: "in-progress", priority: "high", due: "Next Saturday", assignee: "Amirah Safiya" },
      { id: "s-s-2", title: "Check dormitory well-being requests", status: "pending", priority: "medium", due: "Tomorrow", assignee: "Sr. Sarah" },
    ],
    kpis: [
      { label: "Sisters Events", value: "5", hint: "This term" },
      { label: "Peer Mentors", value: "14", hint: "Dorm leads" },
      { label: "Support Cases", value: "18", hint: "Confidential care" },
      { label: "Satisfaction", value: "96%", hint: "Feedback score" },
    ],
  },
  dawah: {
    headName: "Amirah Asiya",
    description: "Sisters-only campus da'wah halqas, welcoming freshman circles, and verified Islamic reminder briefs.",
    members: [
      { id: "dm-s-1", name: "Amirah Asiya", role: "Da'wah Amirah", department: "Chemical Engineering", year: "5th Year", status: "active" },
      { id: "dm-s-2", name: "Sr. Hafsa K.", role: "Outreach Lead", department: "Applied Biology", year: "4th Year", status: "active" },
    ],
    tasks: [
      { id: "d-s-1", title: "Host sisters' weekly mosque orientation & welcome circle", status: "in-progress", priority: "high", due: "Friday", assignee: "Amirah Asiya" },
      { id: "d-s-2", title: "Distribute verified sisters' Adhkar & Ramadan booklets", status: "completed", priority: "medium", due: "Completed", assignee: "Sr. Hafsa K." },
    ],
    kpis: [
      { label: "Sisters Halqas", value: "8", hint: "Weekly outreach" },
      { label: "Freshmen Welcomed", value: "74", hint: "New cohort" },
      { label: "Speakers", value: "5", hint: "Ustazas & mentors" },
      { label: "Privacy", value: "100%", hint: "Sisters-only wings" },
    ],
  },
  tarbiyah: {
    headName: "Amirah Ruqayya",
    description: "Sisters' character mentorship, Murshida leadership coaching, and verified community editorial publishing.",
    members: [
      { id: "tm-s-1", name: "Amirah Ruqayya", role: "Tarbiyah Amirah", department: "Software Engineering", year: "5th Year", status: "active" },
      { id: "tm-s-2", name: "Sr. Salma H.", role: "Editorial Lead", department: "Architecture", year: "4th Year", status: "active" },
    ],
    tasks: [
      { id: "t-s-1", title: "Conduct Murshida character & peer-mentoring workshop", status: "in-progress", priority: "high", due: "Saturday", assignee: "Amirah Ruqayya" },
      { id: "t-s-2", title: "Review sisters' digital reflections for campus digest", status: "pending", priority: "medium", due: "Next Wednesday", assignee: "Sr. Salma H." },
    ],
    kpis: [
      { label: "Tarbiyah Circles", value: "12", hint: "Sisters mentorship" },
      { label: "Murshidas", value: "15", hint: "Senior sisters" },
      { label: "Publications", value: "19", hint: "Verified articles" },
      { label: "Completion", value: "93%", hint: "Term workshops" },
    ],
  },
};

export function resolveAmirSector(rawSlug?: string): AmirSectorDefinition {
  const normalized = (rawSlug || "main").toLowerCase().trim();
  const isSisters = normalized.endsWith("-s");
  const baseKeyRaw = isSisters ? normalized.slice(0, -2) : normalized;
  const key: AmirSectorKey = (
    ["main", "qiraat", "academic", "financial", "social", "dawah", "tarbiyah"] as AmirSectorKey[]
  ).includes(baseKeyRaw as AmirSectorKey)
    ? (baseKeyRaw as AmirSectorKey)
    : "main";

  const base = BROTHERS_SECTORS[key];
  if (!isSisters) {
    return {
      ...base,
      slug: key,
      division: "brothers",
      divisionTitle: "Brothers Division",
    };
  }

  const overlay = SISTERS_OVERLAYS[key];
  return {
    ...base,
    slug: `${key}-s`,
    division: "sisters",
    divisionTitle: "Sisters Division",
    headTitle: "Amirah",
    headName: overlay.headName,
    description: overlay.description,
    members: overlay.members,
    tasks: overlay.tasks,
    kpis: overlay.kpis,
  };
}

export function listAllAmirSectors(division: GenderDivision): AmirSectorDefinition[] {
  const keys: AmirSectorKey[] = ["main", "qiraat", "academic", "financial", "social", "dawah", "tarbiyah"];
  return keys.map((k) => resolveAmirSector(division === "sisters" ? `${k}-s` : k));
}

export interface KhadimVolunteerInput {
  id: string;
  user_id: string;
  university_id: string;
  period: string;
  is_approved: boolean | null;
  preferred_roles?: string[] | null;
}

export interface PlannedKhadimShift {
  khadim_id: string;
  university_id: string;
  assigned_date: string;
  assigned_role: string;
  meal_type: "iftar" | "suhoor" | "both";
}

export interface GenerateShiftOptions {
  universityId: string;
  volunteers: KhadimVolunteerInput[];
  existingShifts?: Pick<PlannedKhadimShift, "khadim_id" | "assigned_date" | "meal_type">[];
  startDate: string;
  daysCount: number;
  roles: string[];
  mealType: "iftar" | "suhoor" | "both";
  maxPerRolePerDay: number;
  seed?: number;
}

function addDays(isoDate: string, days: number): string {
  const [y, m, d] = isoDate.split("-").map(Number);
  const dt = new Date(Date.UTC(y, (m || 1) - 1, (d || 1) + days));
  return dt.toISOString().slice(0, 10);
}

export function generateFairKhadimSchedule(options: GenerateShiftOptions): PlannedKhadimShift[] {
  const eligible = options.volunteers.filter(
    (v) => v.university_id === options.universityId && v.is_approved === true
  );
  if (eligible.length === 0 || options.roles.length === 0 || options.daysCount <= 0) {
    return [];
  }

  const maxPerRole = Math.max(1, options.maxPerRolePerDay);
  const existing = options.existingShifts ?? [];

  // Track total shift counts per volunteer so allocation stays balanced
  const shiftCounts = new Map<string, number>();
  const bookedOnDay = new Set<string>();

  for (const v of eligible) {
    shiftCounts.set(v.id, 0);
  }
  for (const s of existing) {
    shiftCounts.set(s.khadim_id, (shiftCounts.get(s.khadim_id) ?? 0) + 1);
    bookedOnDay.add(`${s.khadim_id}|${s.assigned_date}`);
  }

  // Deterministic pseudo-random tie-breaker when seed provided
  let rngState = options.seed ?? Date.now();
  const nextRand = () => {
    rngState = (rngState * 1664525 + 1013904223) >>> 0;
    return rngState / 4294967296;
  };
  const tieOrder = new Map<string, number>();
  eligible.forEach((v) => tieOrder.set(v.id, nextRand()));

  const planned: PlannedKhadimShift[] = [];

  for (let dayIdx = 0; dayIdx < options.daysCount; dayIdx++) {
    const dateStr = addDays(options.startDate, dayIdx);

    for (const role of options.roles) {
      for (let slot = 0; slot < maxPerRole; slot++) {
        const candidates = eligible
          .filter((v) => !bookedOnDay.has(`${v.id}|${dateStr}`))
          .sort((a, b) => {
            const countDiff = (shiftCounts.get(a.id) ?? 0) - (shiftCounts.get(b.id) ?? 0);
            if (countDiff !== 0) return countDiff;
            const aPref = (a.preferred_roles ?? []).includes(role) ? 0 : 1;
            const bPref = (b.preferred_roles ?? []).includes(role) ? 0 : 1;
            if (aPref !== bPref) return aPref - bPref;
            return (tieOrder.get(a.id) ?? 0) - (tieOrder.get(b.id) ?? 0);
          });

        const chosen = candidates[0];
        if (!chosen) break;

        bookedOnDay.add(`${chosen.id}|${dateStr}`);
        shiftCounts.set(chosen.id, (shiftCounts.get(chosen.id) ?? 0) + 1);

        planned.push({
          khadim_id: chosen.id,
          university_id: options.universityId,
          assigned_date: dateStr,
          assigned_role: role,
          meal_type: options.mealType,
        });
      }
    }
  }

  return planned;
}

export interface AnnualGroupStudentInput {
  id: string;
  full_name: string;
  gender: string;
  university_id: string;
  department: string | null;
  batch_year: string | null;
}

export interface ProposedGroupMember {
  user_id: string;
  full_name: string;
  department: string | null;
  batch_year: string | null;
  role: "Amir" | "Naqeeb" | "Murshid" | "Member";
}

export interface ProposedStudentGroup {
  name: string;
  university_id: string;
  gender: "male" | "female";
  description: string;
  focus_tags: string[];
  activities: string[];
  members: ProposedGroupMember[];
  distinctYears: number;
  hasFamiliarPeerPair: boolean;
}

function yearRank(batchYear: string | null): number {
  const m = (batchYear ?? "").match(/\d+/);
  return m ? Number(m[0]) : 1;
}

export function buildAnnualStudentGroups(params: {
  universityId: string;
  gender: "male" | "female";
  students: AnnualGroupStudentInput[];
  groupPrefix?: string;
  maxGroupSize?: number;
}): ProposedStudentGroup[] {
  const maxSize = Math.min(14, Math.max(2, params.maxGroupSize ?? 14));
  const cohort = params.students.filter(
    (s) =>
      s.university_id === params.universityId &&
      s.gender.toLowerCase() === params.gender
  );
  if (cohort.length === 0) return [];

  const groupCount = Math.ceil(cohort.length / maxSize);
  const buckets: AnnualGroupStudentInput[][] = Array.from({ length: groupCount }, () => []);

  // Sort by department first (so department pairs stay adjacent when round-robining batches)
  // while staggering year levels so every group spans 1st–5th years.
  const byYear = new Map<number, AnnualGroupStudentInput[]>();
  for (const s of cohort) {
    const yr = yearRank(s.batch_year);
    const list = byYear.get(yr) ?? [];
    list.push(s);
    byYear.set(yr, list);
  }

  const sortedYears = [...byYear.keys()].sort((a, b) => b - a);
  const orderedPool: AnnualGroupStudentInput[] = [];
  for (const yr of sortedYears) {
    const list = (byYear.get(yr) ?? []).sort((a, b) =>
      (a.department ?? "").localeCompare(b.department ?? "")
    );
    orderedPool.push(...list);
  }

  // Pair up same-department peers so each group retains >= 2 familiar peers whenever possible
  const pairedOrder: AnnualGroupStudentInput[] = [];
  const used = new Set<string>();
  for (let i = 0; i < orderedPool.length; i++) {
    const first = orderedPool[i];
    if (used.has(first.id)) continue;
    used.add(first.id);
    pairedOrder.push(first);
    const peer = orderedPool.find(
      (candidate) =>
        !used.has(candidate.id) &&
        candidate.department &&
        candidate.department === first.department
    );
    if (peer) {
      used.add(peer.id);
      pairedOrder.push(peer);
    }
  }

  // Deal pairs round-robin across buckets respecting maxSize
  let cursor = 0;
  let idx = 0;
  while (idx < pairedOrder.length) {
    while (buckets[cursor].length >= maxSize) {
      cursor = (cursor + 1) % groupCount;
    }
    buckets[cursor].push(pairedOrder[idx++]);
    if (idx < pairedOrder.length && buckets[cursor].length < maxSize) {
      // Keep the familiar peer in the same bucket if there's room and same department
      const prev = buckets[cursor][buckets[cursor].length - 1];
      const next = pairedOrder[idx];
      if (prev.department && prev.department === next.department) {
        buckets[cursor].push(next);
        idx++;
      }
    }
    cursor = (cursor + 1) % groupCount;
  }

  const label = params.gender === "female" ? "Sisters" : "Brothers";
  const prefix = params.groupPrefix?.trim() || `${label} Circle`;

  return buckets
    .filter((b) => b.length > 0)
    .map((groupStudents, groupIdx) => {
      // Sort descending by academic year so senior students take Amir, Naqeeb, Murshid roles
      const ranked = [...groupStudents].sort(
        (a, b) => yearRank(b.batch_year) - yearRank(a.batch_year)
      );
      const members: ProposedGroupMember[] = ranked.map((s, pos) => ({
        user_id: s.id,
        full_name: s.full_name,
        department: s.department,
        batch_year: s.batch_year,
        role:
          pos === 0
            ? "Amir"
            : pos === 1
              ? "Naqeeb"
              : pos === 2
                ? "Murshid"
                : "Member",
      }));

      const deptCounts = new Map<string, number>();
      members.forEach((m) => {
        if (m.department) {
          deptCounts.set(m.department, (deptCounts.get(m.department) ?? 0) + 1);
        }
      });

      const distinctYears = new Set(members.map((m) => yearRank(m.batch_year))).size;
      const hasFamiliarPeerPair = [...deptCounts.values()].some((count) => count >= 2);

      return {
        name: `${prefix} ${String(groupIdx + 1).padStart(2, "0")}`,
        university_id: params.universityId,
        gender: params.gender,
        description: `Balanced ${label.toLowerCase()} study & brotherhood circle spanning ${distinctYears} batch year${distinctYears === 1 ? "" : "s"}.`,
        focus_tags: ["Quran Circle", "Academic Tutoring", "Peer Support"],
        activities: ["Weekly Halaqa", "Exam Prep", "Community Service"],
        members,
        distinctYears,
        hasFamiliarPeerPair,
      };
    });
}

export interface ElectionCandidate {
  id: string;
  name: string;
  department: string;
  votes: number;
  verifiedIdentity: boolean;
}

export interface ElectionTallySummary {
  totalVotes: number;
  leaderId: string | null;
  leaderName: string | null;
  unverifiedCandidates: number;
  rows: (ElectionCandidate & { sharePercent: number })[];
}

export function tallySectorElection(candidates: ElectionCandidate[]): ElectionTallySummary {
  const totalVotes = candidates.reduce((sum, c) => sum + Math.max(0, c.votes), 0);
  const sorted = [...candidates].sort((a, b) => b.votes - a.votes);
  const leader = totalVotes > 0 ? sorted[0] ?? null : null;

  return {
    totalVotes,
    leaderId: leader?.id ?? null,
    leaderName: leader?.name ?? null,
    unverifiedCandidates: candidates.filter((c) => !c.verifiedIdentity).length,
    rows: sorted.map((c) => ({
      ...c,
      sharePercent: totalVotes > 0 ? Math.round((Math.max(0, c.votes) / totalVotes) * 100) : 0,
    })),
  };
}
