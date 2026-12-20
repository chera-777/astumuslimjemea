import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { HelmetProvider } from "react-helmet-async";
import Index from "@/pages/Index";
import { AuthDialog } from "@/components/AuthDialog";
import { listAllAmirSectors, resolveAmirSector } from "@/lib/portalWorkflows";

vi.mock("@/contexts/AuthContext", () => ({
  useAuth: () => ({
    user: null,
    profile: null,
    roles: [],
    memberships: [],
    loading: false,
    authError: null,
    oauthError: null,
    clearOAuthError: vi.fn(),
    retryAuth: vi.fn(),
  }),
}));

vi.mock("@/hooks/useGoogleSignInAvailability", () => ({
  useGoogleSignInAvailability: () => true,
}));

describe("Project refinement requirements", () => {
  afterEach(cleanup);

  it("renders Get Started cleanly with Jamaa seal, 4 corner leaves, no portal links, and hidden 5-tap staff access", () => {
    const { container } = render(
      <HelmetProvider>
        <MemoryRouter>
          <Index />
        </MemoryRouter>
      </HelmetProvider>
    );

    expect(screen.getByRole("heading", { name: "Welcome" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Get Started" })).toBeInTheDocument();
    expect(screen.getByAltText("ASTU Muslim Students Jemea official seal")).toBeInTheDocument();

    // Portal labels must not clutter the Get Started page
    expect(screen.queryByText(/Student Portal/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Amir Portal/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Committee Portal/i)).not.toBeInTheDocument();

    // All 4 corner decorative leaves must be present
    const leafContainer = container.querySelector('[aria-hidden="true"].pointer-events-none.absolute.inset-0');
    expect(leafContainer?.querySelectorAll("img").length).toBe(4);

    // Hidden 5-tap trigger still opens StaffAuthDialog
    const emblem = screen.getByRole("button", { name: "ASTU Muslim Jemea emblem" });
    for (let i = 0; i < 5; i++) {
      fireEvent.click(emblem);
    }
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(screen.getByText(/System administration workspace/i)).toBeInTheDocument();
  });

  it("displays clear placeholders across Student Sign In and Sign Up steps", () => {
    render(
      <MemoryRouter>
        <AuthDialog open onOpenChange={vi.fn()} defaultMode="register" />
      </MemoryRouter>
    );

    const nameInput = screen.getByLabelText("Full name") as HTMLInputElement;
    const emailInput = screen.getByLabelText("Email") as HTMLInputElement;
    expect(nameInput.placeholder).toBeTruthy();
    expect(emailInput.placeholder).toBeTruthy();

    fireEvent.change(nameInput, { target: { value: "Abdurahman Kedir" } });
    fireEvent.change(emailInput, { target: { value: "abdurahman@astu.edu.et" } });
    fireEvent.click(screen.getByRole("button", { name: /Next/i }));
    // Step 2 has selects (gender & university)
    expect(screen.getByText("Choose gender")).toBeInTheDocument();
    expect(screen.getByText("Choose university")).toBeInTheDocument();
  });

  it("displays clear placeholders on Student Sign In form", () => {
    render(
      <MemoryRouter>
        <AuthDialog open onOpenChange={vi.fn()} defaultMode="signin" />
      </MemoryRouter>
    );

    expect((screen.getByLabelText("Email") as HTMLInputElement).placeholder).toBeTruthy();
    expect((screen.getByLabelText("Password") as HTMLInputElement).placeholder).toBeTruthy();
  });

  it("resolves all 7 core sectors including Qira'at, Da'wah, and Tarbiyah in both Brothers and Sisters divisions", () => {
    const brothersQiraat = resolveAmirSector("qiraat");
    expect(brothersQiraat.title).toBe("Qira'at Sector");
    expect(brothersQiraat.division).toBe("brothers");

    const sistersQiraat = resolveAmirSector("qiraat-s");
    expect(sistersQiraat.title).toBe("Qira'at Sector");
    expect(sistersQiraat.division).toBe("sisters");
    expect(sistersQiraat.headTitle).toBe("Amirah");

    const allKeys = listAllAmirSectors("brothers").map((s) => s.key);
    expect(allKeys).toEqual(["main", "qiraat", "academic", "financial", "social", "dawah", "tarbiyah"]);
  });
});
