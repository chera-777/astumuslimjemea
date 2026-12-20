import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import {
  AdminSignInForm,
  AmirSignInForm,
  CommitteeSignInForm,
} from "@/components/auth/StaffAuthDialog";

const mocks = vi.hoisted(() => ({
  signIn: vi.fn(),
  getUser: vi.fn(),
  signOut: vi.fn(),
  rpc: vi.fn(),
  roles: vi.fn(),
  profileSingle: vi.fn(),
  memberships: vi.fn(),
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    auth: {
      signInWithPassword: mocks.signIn,
      getUser: mocks.getUser,
      signOut: mocks.signOut,
    },
    rpc: mocks.rpc,
    from: (table: string) => {
      if (table === "user_roles") {
        return { select: () => ({ eq: mocks.roles }) };
      }
      if (table === "profiles") {
        return { select: () => ({ eq: () => ({ maybeSingle: mocks.profileSingle }) }) };
      }
      if (table === "unit_memberships") {
        return { select: () => ({ eq: () => ({ eq: mocks.memberships }) }) };
      }
      return { select: () => ({ eq: mocks.roles }) };
    },
  },
}));

describe("Controlled staff authentication (Amir, Committee, Admin)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.signIn.mockResolvedValue({ error: null });
    mocks.getUser.mockResolvedValue({ data: { user: { id: "verified-user" } }, error: null });
    mocks.signOut.mockResolvedValue({ error: null });
    mocks.rpc.mockResolvedValue({ data: "staff@astu.edu.et", error: null });
    mocks.profileSingle.mockResolvedValue({ data: { is_active: true }, error: null });
    mocks.memberships.mockResolvedValue({ data: [], error: null });
  });

  afterEach(cleanup);

  const fill = (identifier = "account@example.com") => {
    fireEvent.change(screen.getByLabelText(/Email or Username/i), {
      target: { value: identifier },
    });
    fireEvent.change(screen.getByLabelText("Password"), {
      target: { value: "test-password" },
    });
  };

  it("routes an assigned admin to Admin only after revalidating their identity", async () => {
    mocks.roles.mockResolvedValue({ data: [{ role: "student" }, { role: "admin" }], error: null });
    const done = vi.fn();
    render(<AdminSignInForm onSignedIn={done} onBusyChange={vi.fn()} />);
    fill();
    fireEvent.click(screen.getByRole("button", { name: "Sign in to Admin" }));

    await waitFor(() => expect(done).toHaveBeenCalledWith("/admin"));
    expect(mocks.getUser).toHaveBeenCalledOnce();
    expect(mocks.roles).toHaveBeenCalledWith("user_id", "verified-user");
  });

  it("resolves @username via RPC and routes sector Amir directly to their assigned sector", async () => {
    mocks.roles.mockResolvedValue({ data: [{ role: "student" }, { role: "amir" }], error: null });
    mocks.memberships.mockResolvedValue({
      data: [
        {
          id: "mem-q",
          user_id: "verified-user",
          university_id: "astu",
          unit_id: "unit-qiraat",
          portal_kind: "amir_sector",
          division: "sisters",
          position_role: "general_leader",
          custom_title: null,
          permissions: {},
          is_active: true,
          portal_units: { slug: "qiraat", name: "Qira'at Sector" },
        },
      ],
      error: null,
    });

    const done = vi.fn();
    render(<AmirSignInForm onSignedIn={done} onBusyChange={vi.fn()} />);
    fill("@amirah.khadija");
    fireEvent.click(screen.getByRole("button", { name: "Sign in to Amir Portal" }));

    await waitFor(() => expect(done).toHaveBeenCalledWith("/portal/amirs/qiraat-s"));
    expect(mocks.rpc).toHaveBeenCalledWith("resolve_staff_login_email", {
      _identifier: "@amirah.khadija",
    });
    expect(mocks.signIn).toHaveBeenCalledWith({
      email: "staff@astu.edu.et",
      password: "test-password",
    });
  });

  it("routes an assigned committee member to Committee", async () => {
    mocks.roles.mockResolvedValue({ data: [{ role: "student" }, { role: "committee" }], error: null });
    const done = vi.fn();
    render(<CommitteeSignInForm onSignedIn={done} onBusyChange={vi.fn()} />);
    fill();
    fireEvent.click(screen.getByRole("button", { name: "Sign in to Committee" }));
    await waitFor(() => expect(done).toHaveBeenCalledWith("/portal/committee"));
  });

  it("routes a unit-scoped committee officer directly to their assigned committee tab", async () => {
    mocks.roles.mockResolvedValue({ data: [{ role: "committee" }], error: null });
    mocks.memberships.mockResolvedValue({
      data: [
        {
          id: "mem-audit",
          user_id: "verified-user",
          university_id: "astu",
          unit_id: "unit-audit",
          portal_kind: "committee",
          division: "both",
          position_role: "general_leader",
          custom_title: null,
          permissions: {},
          is_active: true,
          portal_units: { slug: "audit", name: "Shura Audit & Compliance Committee" },
        },
      ],
      error: null,
    });

    const done = vi.fn();
    render(<CommitteeSignInForm onSignedIn={done} onBusyChange={vi.fn()} />);
    fill("@audit.lead");
    fireEvent.click(screen.getByRole("button", { name: "Sign in to Committee" }));
    await waitFor(() => expect(done).toHaveBeenCalledWith("/portal/committee?unit=audit"));
  });

  it("blocks deactivated portal accounts and signs them back out", async () => {
    mocks.roles.mockResolvedValue({ data: [{ role: "amir" }], error: null });
    mocks.profileSingle.mockResolvedValue({ data: { is_active: false }, error: null });
    const done = vi.fn();
    render(<AmirSignInForm onSignedIn={done} onBusyChange={vi.fn()} />);
    fill();
    fireEvent.click(screen.getByRole("button", { name: "Sign in to Amir Portal" }));

    await waitFor(() => expect(screen.getByRole("alert")).toHaveTextContent(/deactivated/i));
    expect(mocks.signOut).toHaveBeenCalledOnce();
    expect(done).not.toHaveBeenCalled();
  });

  it("signs students back out of staff forms without routing them into a staff portal", async () => {
    mocks.roles.mockResolvedValue({ data: [{ role: "student" }], error: null });
    const done = vi.fn();
    render(<AdminSignInForm onSignedIn={done} onBusyChange={vi.fn()} />);
    fill();
    fireEvent.click(screen.getByRole("button", { name: "Sign in to Admin" }));
    await waitFor(() => expect(screen.getByRole("alert")).toBeVisible());
    expect(mocks.signOut).toHaveBeenCalledOnce();
    expect(done).not.toHaveBeenCalled();
  });

  it("fails closed when role records cannot be read", async () => {
    mocks.roles.mockResolvedValue({ data: null, error: new Error("unavailable") });
    const done = vi.fn();
    render(<CommitteeSignInForm onSignedIn={done} onBusyChange={vi.fn()} />);
    fill();
    fireEvent.click(screen.getByRole("button", { name: "Sign in to Committee" }));
    await waitFor(() => expect(screen.getByRole("alert")).toBeVisible());
    expect(mocks.signOut).toHaveBeenCalledOnce();
    expect(done).not.toHaveBeenCalled();
  });
});