import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { HelmetProvider } from "react-helmet-async";
import { StudentVerificationPage } from "@/pages/StudentVerificationPage";
import { PortalDirectory } from "@/components/admin/PortalDirectory";

vi.mock("@/integrations/supabase/client", () => ({
  isSupabaseConfigured: false,
  supabase: {},
}));

vi.mock("@/contexts/AuthContext", () => ({
  useAuth: () => ({
    user: { id: "student-test-1" },
    profile: {
      id: "student-test-1",
      full_name: "",
      phone: null,
      gender: "male",
      university_id: "astu",
      department: null,
      batch_year: null,
      semester: null,
      academic_school: null,
      student_id: null,
      is_cafe_student: true,
      profile_photo_url: null,
      id_card_url: null,
      is_verified: false,
    },
    roles: ["student"],
    memberships: [],
    isSuperAdmin: false,
    isActiveAccount: true,
    loading: false,
    refreshProfile: vi.fn().mockResolvedValue(undefined),
    signOut: vi.fn().mockResolvedValue(undefined),
  }),
}));

vi.mock("@/components/layout/AppLayout", () => ({
  AppLayout: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));

vi.mock("sonner", () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
    info: vi.fn(),
  },
}));

describe("StudentVerificationPage independent methods & 2nd-year 1st-semester school filter", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  afterEach(() => {
    cleanup();
  });

  const renderPage = () =>
    render(
      <HelmetProvider>
        <MemoryRouter initialEntries={["/verification"]}>
          <StudentVerificationPage />
        </MemoryRouter>
      </HelmetProvider>
    );

  it("renders two independent verification tabs and hides inactive method fields", async () => {
    renderPage();

    await waitFor(() =>
      expect(screen.getByRole("tab", { name: /Automatic Enrollment Verification/i })).toBeInTheDocument()
    );

    // Option 1 active by default -> Option 2 Student ID field must NOT be rendered
    expect(screen.getByRole("button", { name: /Verify Enrollment Automatically/i })).toBeInTheDocument();
    expect(screen.queryByLabelText(/ASTU Student ID Number/i)).not.toBeInTheDocument();

    // Switch to Option 2 -> Option 1 submit button disappears, Option 2 fields appear
    fireEvent.click(screen.getByRole("tab", { name: /Student ID Card Upload Verification/i }));
    await waitFor(() =>
      expect(screen.getByLabelText(/ASTU Student ID Number/i)).toBeInTheDocument()
    );
    expect(
      screen.queryByRole("button", { name: /Verify Enrollment Automatically/i })
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /Submit ID Card for Administrator Review/i })
    ).toBeInTheDocument();
  });

  it("shows conditional Academic School strictly before Department only for 2nd year + 1st semester", async () => {
    if (!Element.prototype.hasPointerCapture) {
      Element.prototype.hasPointerCapture = () => false;
    }
    if (!Element.prototype.scrollIntoView) {
      Element.prototype.scrollIntoView = () => {};
    }

    renderPage();

    await waitFor(() =>
      expect(screen.getByRole("combobox", { name: /Class year/i })).toBeInTheDocument()
    );

    expect(screen.queryByRole("combobox", { name: /Academic school/i })).not.toBeInTheDocument();

    // Select 2nd year + 1st semester
    fireEvent.click(screen.getByRole("combobox", { name: /Class year/i }));
    fireEvent.click(screen.getByRole("option", { name: "2nd year" }));
    fireEvent.click(screen.getByRole("combobox", { name: /Semester/i }));
    fireEvent.click(screen.getByRole("option", { name: "1st semester" }));

    const schoolTrigger = await screen.findByRole("combobox", { name: /Academic school/i });
    const deptTrigger = screen.getByRole("combobox", { name: /Department/i });

    // Confirm School appears before Department in DOM order
    expect(
      Boolean(schoolTrigger.compareDocumentPosition(deptTrigger) & Node.DOCUMENT_POSITION_FOLLOWING)
    ).toBe(true);

    // Open School options and verify the 3 exact engineering schools
    fireEvent.click(schoolTrigger);
    expect(
      screen.getByRole("option", { name: "School of Electrical and Communication Engineering" })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("option", {
        name: "School of Mechanical, Chemical, and Materials Science and Engineering",
      })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("option", {
        name: "School of Civil, Architecture, and Water Resources Management Engineering",
      })
    ).toBeInTheDocument();

    fireEvent.click(
      screen.getByRole("option", { name: "School of Electrical and Communication Engineering" })
    );

    // Department dropdown must only list the 3 departments under Electrical & Communication
    fireEvent.click(deptTrigger);
    expect(screen.getByRole("option", { name: "Computer Science & Engineering" })).toBeInTheDocument();
    expect(
      screen.getByRole("option", { name: "Electrical Power & Control Engineering" })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("option", { name: "Electronics & Communication Engineering" })
    ).toBeInTheDocument();
    expect(screen.queryByRole("option", { name: "Civil Engineering" })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("option", { name: "Computer Science & Engineering" }));

    // Switching to 2nd semester hides Academic School and unlocks all departments
    fireEvent.click(screen.getByRole("combobox", { name: /Semester/i }));
    fireEvent.click(screen.getByRole("option", { name: "2nd semester" }));
    await waitFor(() =>
      expect(screen.queryByRole("combobox", { name: /Academic school/i })).not.toBeInTheDocument()
    );
  });

  it("never stalls at 33%/35% on Option 1 failure and reaches 100% automatically on unique match", async () => {
    renderPage();

    const nameInput = await screen.findByLabelText(/Official Full Name/i);
    fireEvent.change(nameInput, { target: { value: "Unmatched Student Example" } });
    fireEvent.click(screen.getByRole("button", { name: /Verify Enrollment Automatically/i }));

    await waitFor(() =>
      expect(screen.getByRole("button", { name: /Switch to Student ID Card Upload/i })).toBeInTheDocument()
    );
    expect(document.body.textContent).not.toContain("33%");
    expect(document.body.textContent).not.toContain("35%");

    // Retry with unique matching name -> completes to 100% without ID upload
    fireEvent.change(nameInput, { target: { value: "Yusuf Mohammed Kedir" } });
    fireEvent.click(screen.getByRole("button", { name: /Verify Enrollment Automatically/i }));

    await waitFor(() => expect(document.body.textContent).toContain("100% complete"));
    expect(document.body.textContent).toContain("Automatically Verified");
  });
});

describe("PortalDirectory admin catalog", () => {
  afterEach(cleanup);

  it("lists all 21 admin portals (1 Super Admin + 15 Amir Sectors + 5 Committees) with inspect and first-admin creation actions", () => {
    const onProvision = vi.fn();
    render(
      <MemoryRouter>
        <PortalDirectory
          roster={[]}
          isSuperAdmin
          isAdmin
          hasSuperAdminAccount
          onProvisionPortal={onProvision}
        />
      </MemoryRouter>
    );

    expect(document.body.textContent).toContain("Qira'at Sector (Brothers)");
    expect(document.body.textContent).toContain("Qira'at Sector (Sisters)");
    expect(document.body.textContent).toContain("Da'wah & Outreach Sector (Brothers)");
    expect(document.body.textContent).toContain("Tarbiyah & Media Sector (Sisters)");
    expect(document.body.textContent).toContain("Khadim Service Committee");
    expect(document.body.textContent).toContain("Shura Audit & Compliance Committee");
    expect(document.body.textContent).toContain("Ethics & Arbitration Committee");
    expect(document.body.textContent).not.toMatch(/\bCrowd Sector\b/i);

    const provisionButtons = screen.getAllByRole("button", {
      name: /Create First Admin|Manage Accounts/i,
    });
    expect(provisionButtons.length).toBeGreaterThanOrEqual(20);
    fireEvent.click(provisionButtons[0]);
    expect(onProvision).toHaveBeenCalledOnce();
  });
});
