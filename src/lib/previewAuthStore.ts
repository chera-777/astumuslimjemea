import type { Session, User } from "@supabase/supabase-js";
import type { Profile } from "@/contexts/AuthContext";
import type { UnitMembershipRecord } from "@/lib/portalRBAC";

export const PREVIEW_AUTH_USERS_KEY = "astu:preview_auth_users_v1";
export const PREVIEW_AUTH_SESSION_KEY = "astu:preview_auth_session_v1";
export const PREVIEW_AUTH_CHANGE_EVENT = "astu:preview-auth-change";

export interface PreviewAuthAccount {
  id: string;
  email: string;
  username: string;
  fullName: string;
  gender: "male" | "female";
  universityId: string;
  department: string;
  batchYear: string;
  salt: string;
  passwordHash: string;
  roles: string[];
  isSuperAdmin: boolean;
  isActive: boolean;
  hasSignedIn?: boolean;
  memberships: UnitMembershipRecord[];
  createdAt: string;
}

export interface PreviewSessionPayload {
  user: User;
  session: Session;
  profile: Profile;
  roles: string[];
  memberships: UnitMembershipRecord[];
}

function getStorage(): Storage | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

function toHex(bytes: Uint8Array): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

function randomHex(byteLength: number): string {
  const arr = new Uint8Array(byteLength);
  if (typeof globalThis !== "undefined" && globalThis.crypto?.getRandomValues) {
    globalThis.crypto.getRandomValues(arr);
  } else {
    for (let i = 0; i < arr.length; i += 1) {
      arr[i] = Math.floor(Math.random() * 256);
    }
  }
  return toHex(arr);
}

export async function hashPasswordWithSalt(password: string, salt: string): Promise<string> {
  const input = new TextEncoder().encode(`${salt}:${password}`);
  if (typeof globalThis !== "undefined" && globalThis.crypto?.subtle) {
    const digest = await globalThis.crypto.subtle.digest("SHA-256", input);
    return toHex(new Uint8Array(digest));
  }
  // Minimal deterministic fallback only when Web Crypto subtle is absent in headless test runners
  let h = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input[i];
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(16).padStart(8, "0");
}

export function generatePreviewTemporaryPassword(): string {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789!@#$";
  const bytes = new Uint8Array(12);
  if (typeof globalThis !== "undefined" && globalThis.crypto?.getRandomValues) {
    globalThis.crypto.getRandomValues(bytes);
  }
  return Array.from(bytes, (b) => alphabet[b % alphabet.length]).join("");
}

export function readPreviewAccounts(): PreviewAuthAccount[] {
  const storage = getStorage();
  if (!storage) return [];
  try {
    const raw = storage.getItem(PREVIEW_AUTH_USERS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as PreviewAuthAccount[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writePreviewAccounts(accounts: PreviewAuthAccount[]) {
  const storage = getStorage();
  if (!storage) return;
  try {
    storage.setItem(PREVIEW_AUTH_USERS_KEY, JSON.stringify(accounts));
  } catch {
    // Ignore quota errors
  }
}

function notifyPreviewAuthChanged() {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent(PREVIEW_AUTH_CHANGE_EVENT));
  }
}

export function hasPreviewSuperAdmin(): boolean {
  return readPreviewAccounts().some((acc) => acc.isSuperAdmin && acc.isActive);
}

function buildSessionPayload(account: PreviewAuthAccount): PreviewSessionPayload {
  const nowIso = new Date().toISOString();
  const user: User = {
    id: account.id,
    aud: "authenticated",
    role: "authenticated",
    email: account.email,
    email_confirmed_at: account.createdAt,
    phone: "",
    confirmed_at: account.createdAt,
    last_sign_in_at: nowIso,
    app_metadata: { provider: "email", providers: ["email"] },
    user_metadata: { full_name: account.fullName },
    identities: [],
    created_at: account.createdAt,
    updated_at: nowIso,
  };

  const session: Session = {
    access_token: `preview-token-${account.id}`,
    refresh_token: `preview-refresh-${account.id}`,
    expires_in: 86400,
    token_type: "bearer",
    user,
  };

  const profile: Profile = {
    id: account.id,
    full_name: account.fullName,
    username: `@${account.username}`,
    bio: account.isSuperAdmin
      ? "Master Super Administrator overseeing all ASTU Muslim Jemea portals."
      : null,
    phone: null,
    gender: account.gender,
    university_id: account.universityId,
    department: account.department,
    batch_year: account.batchYear,
    semester: null,
    academic_school: null,
    student_id: null,
    is_cafe_student: false,
    profile_photo_url: null,
    id_card_url: null,
    is_verified: true,
    is_active: account.isActive,
    is_super_admin: account.isSuperAdmin,
  };

  const roles = account.isSuperAdmin
    ? Array.from(new Set(["super_admin", "admin", "amir", "committee", "student", ...account.roles]))
    : [...account.roles];

  return {
    user,
    session,
    profile,
    roles,
    memberships: account.memberships.filter((m) => m.isActive),
  };
}

export async function bootstrapPreviewSuperAdmin(params: {
  fullName: string;
  email: string;
  username: string;
  password: string;
  gender?: "male" | "female";
}): Promise<PreviewSessionPayload> {
  const existing = readPreviewAccounts();
  if (existing.some((a) => a.isSuperAdmin && a.isActive)) {
    throw new Error("Master Super Admin is already initialized. Sign in with your existing credentials.");
  }

  const fullName = params.fullName.trim();
  const email = params.email.trim().toLowerCase();
  const username = params.username.trim().toLowerCase().replace(/^@+/, "") || email.split("@")[0];
  const password = params.password;

  if (fullName.length < 3) throw new Error("Enter a full name (at least 3 characters).");
  if (!email.includes("@")) throw new Error("Enter a valid email address.");
  if (!/^[a-z0-9_.-]{3,32}$/.test(username)) {
    throw new Error("Username must be 3–32 letters, numbers, dots, underscores, or hyphens.");
  }
  if (password.length < 8) {
    throw new Error("Master Super Admin password must be at least 8 characters long.");
  }

  const salt = randomHex(16);
  const passwordHash = await hashPasswordWithSalt(password, salt);
  const account: PreviewAuthAccount = {
    id: `super-admin-${Date.now()}`,
    email,
    username,
    fullName,
    gender: params.gender === "female" ? "female" : "male",
    universityId: "astu",
    department: "Main Sector Administration",
    batchYear: "5th year",
    salt,
    passwordHash,
    roles: ["super_admin", "admin", "amir", "committee", "student"],
    isSuperAdmin: true,
    isActive: true,
    hasSignedIn: true,
    memberships: [],
    createdAt: new Date().toISOString(),
  };

  writePreviewAccounts([account, ...existing]);
  const storage = getStorage();
  storage?.setItem(PREVIEW_AUTH_SESSION_KEY, JSON.stringify({ userId: account.id }));
  notifyPreviewAuthChanged();
  return buildSessionPayload(account);
}

export async function upsertPreviewStaffCredential(params: {
  userId: string;
  fullName: string;
  email: string;
  username: string;
  gender: "male" | "female";
  department: string;
  batchYear: string;
  roles: string[];
  membership: UnitMembershipRecord;
  initialPassword?: string;
}): Promise<{ temporaryPassword: string }> {
  const password = params.initialPassword?.trim() || generatePreviewTemporaryPassword();
  const salt = randomHex(16);
  const passwordHash = await hashPasswordWithSalt(password, salt);

  const accounts = readPreviewAccounts();
  const cleanEmail = params.email.trim().toLowerCase();
  const cleanUser = params.username.trim().toLowerCase().replace(/^@+/, "");
  const existingIdx = accounts.findIndex(
    (a) => a.id === params.userId || a.email === cleanEmail || a.username === cleanUser
  );

  if (existingIdx >= 0) {
    const prev = accounts[existingIdx];
    const nextMemberships = [
      params.membership,
      ...prev.memberships.filter((m) => m.id !== params.membership.id),
    ];
    accounts[existingIdx] = {
      ...prev,
      fullName: params.fullName,
      email: cleanEmail,
      username: cleanUser,
      roles: Array.from(new Set([...prev.roles, ...params.roles])),
      memberships: nextMemberships,
      salt,
      passwordHash,
      isActive: true,
    };
  } else {
    accounts.unshift({
      id: params.userId,
      email: cleanEmail,
      username: cleanUser,
      fullName: params.fullName,
      gender: params.gender,
      universityId: params.membership.universityId || "astu",
      department: params.department,
      batchYear: params.batchYear,
      salt,
      passwordHash,
      roles: Array.from(new Set(["student", ...params.roles])),
      isSuperAdmin: false,
      isActive: true,
      hasSignedIn: false,
      memberships: [params.membership],
      createdAt: new Date().toISOString(),
    });
  }

  writePreviewAccounts(accounts);
  return { temporaryPassword: password };
}

export function setPreviewAccountActive(userId: string, isActive: boolean) {
  const accounts = readPreviewAccounts().map((acc) => {
    if (acc.id !== userId) return acc;
    if (acc.isSuperAdmin) return acc;
    return { ...acc, isActive };
  });
  writePreviewAccounts(accounts);
  const active = getPreviewSession();
  if (!isActive && active?.user.id === userId) {
    signOutPreview();
  }
}

export async function signInPreviewStaff(
  identifier: string,
  password: string
): Promise<PreviewSessionPayload> {
  const cleaned = identifier.trim().toLowerCase().replace(/^@+/, "");
  if (!cleaned) throw new Error("Enter your assigned email or username.");
  if (!password) throw new Error("Enter your password.");

  const accounts = readPreviewAccounts();
  const account = accounts.find(
    (a) => a.email === cleaned || a.username === cleaned
  );
  if (!account) {
    throw new Error("Invalid portal credentials or account not yet provisioned.");
  }
  if (!account.isActive) {
    throw new Error("This portal account has been deactivated. Contact an administrator.");
  }

  const candidateHash = await hashPasswordWithSalt(password, account.salt);
  if (candidateHash !== account.passwordHash) {
    throw new Error("Invalid email/username or password.");
  }

  const nextAccounts = accounts.map((a) =>
    a.id === account.id ? { ...a, hasSignedIn: true } : a
  );
  writePreviewAccounts(nextAccounts);

  const storage = getStorage();
  storage?.setItem(PREVIEW_AUTH_SESSION_KEY, JSON.stringify({ userId: account.id }));
  notifyPreviewAuthChanged();
  return buildSessionPayload({ ...account, hasSignedIn: true });
}

export async function updatePreviewPassword(userId: string, newPassword: string): Promise<boolean> {
  if (newPassword.length < 8) {
    throw new Error("Password must be at least 8 characters long.");
  }
  const accounts = readPreviewAccounts();
  const target = accounts.find((a) => a.id === userId);
  if (!target) return false;
  const salt = randomHex(16);
  const passwordHash = await hashPasswordWithSalt(newPassword, salt);
  writePreviewAccounts(
    accounts.map((a) => (a.id === userId ? { ...a, salt, passwordHash } : a))
  );
  return true;
}

export function getPreviewSession(): PreviewSessionPayload | null {
  const storage = getStorage();
  if (!storage) return null;
  try {
    const raw = storage.getItem(PREVIEW_AUTH_SESSION_KEY);
    if (!raw) return null;
    const { userId } = JSON.parse(raw) as { userId?: string };
    if (!userId) return null;
    const account = readPreviewAccounts().find((a) => a.id === userId);
    if (!account || !account.isActive) return null;
    return buildSessionPayload(account);
  } catch {
    return null;
  }
}

export function signOutPreview(): void {
  const storage = getStorage();
  storage?.removeItem(PREVIEW_AUTH_SESSION_KEY);
  notifyPreviewAuthChanged();
}
