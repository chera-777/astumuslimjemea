import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const MIGRATIONS_DIR = path.join(ROOT, "supabase", "migrations");
const CONFIG_PATH = path.join(ROOT, "supabase", "config.toml");

function readMigration(prefix: string): string {
  const files = fs.readdirSync(MIGRATIONS_DIR).filter((f) => f.startsWith(prefix));
  expect(files.length, `Expected migration starting with ${prefix}`).toBe(1);
  return fs.readFileSync(path.join(MIGRATIONS_DIR, files[0]), "utf8");
}

describe("Supabase migration integrity & 21-portal convergence", () => {
  it("contains no destructive table drops, truncations, or bulk deletes in Nov-Dec 2026 migrations", () => {
    const files = fs
      .readdirSync(MIGRATIONS_DIR)
      .filter((f) => f.startsWith("202611") || f.startsWith("202612"))
      .sort();

    for (const file of files) {
      const sql = fs.readFileSync(path.join(MIGRATIONS_DIR, file), "utf8");
      expect(sql, `${file} must not DROP TABLE`).not.toMatch(/\bDROP\s+TABLE\b/i);
      expect(sql, `${file} must not TRUNCATE`).not.toMatch(/\bTRUNCATE\b/i);
      expect(sql, `${file} must not DELETE FROM`).not.toMatch(/\bDELETE\s+FROM\b/i);
    }
  });

  it("keeps 20261216180857 and 20261216181018 idempotent for fresh resets and replays", () => {
    const m180857 = readMigration("20261216180857_");
    const createTableMatches = [...m180857.matchAll(/CREATE\s+TABLE\s+(?!IF\s+NOT\s+EXISTS)/gi)];
    expect(createTableMatches.length).toBe(0);

    const m181018 = readMigration("20261216181018_");
    expect(m181018).toContain("to_regprocedure('private.get_community_directory()')");
    expect(m181018).toContain("CREATE OR REPLACE FUNCTION public.get_community_directory()");
  });

  it("positions 20261217000000 after 20261216181737 and converges all missing schema, storage & 21-portal RPCs", () => {
    const files = fs.readdirSync(MIGRATIONS_DIR).sort();
    const idx181737 = files.findIndex((f) => f.startsWith("20261216181737_"));
    const idx121700 = files.indexOf("20261217000000_complete_21_portal_bootstrap_hardening.sql");
    expect(idx181737).toBeGreaterThan(-1);
    expect(idx121700).toBeGreaterThan(idx181737);

    const finalSql = readMigration("20261217000000_");
    for (const required of [
      "is_super_admin",
      "is_active",
      "semester",
      "academic_school",
      "public.student_verifications",
      "public.verification_audit_logs",
      "public.submit_student_verification",
      "public.review_student_verification",
      "public.admin_student_verifications",
      "public.sector_directives",
      "public.sector_reports",
      "public.academic_programs",
      "public.islamic_resources_items",
      "public.financial_campaigns",
      "public.financial_ledger_entries",
      "public.welfare_items",
      "public.has_super_admin()",
      "public.resolve_staff_login_email",
      "public.portal_staff_directory()",
      "public.portal_initialization_status()",
      "public.protect_profile_fields()",
      "public.enforce_portal_membership_rules()",
      "public.guard_unit_membership()",
      "('amir_sector', 'main'",
      "('amir_sector', 'qiraat'",
      "('amir_sector', 'academic'",
      "('amir_sector', 'financial'",
      "('amir_sector', 'social'",
      "('amir_sector', 'dawah'",
      "('amir_sector', 'tarbiyah'",
      "('committee', 'election'",
      "('committee', 'khadim'",
      "('committee', 'welfare'",
      "('committee', 'audit'",
      "('committee', 'ethics'",
      "private.can_access_community_attachment",
    ]) {
      expect(finalSql).toContain(required);
    }

    // Must drop permissive community-attachments policy rather than leaving it active
    expect(finalSql).not.toContain('CREATE POLICY "Authenticated read community attachments"');
  });

  it("configures verify_jwt = false for pre-auth Edge Functions while failing closed on bootstrap secret", () => {
    const toml = fs.readFileSync(CONFIG_PATH, "utf8");
    expect(toml).toContain('project_id = "vipijigpdrfhnpbszfql"');
    expect(toml).toMatch(/\[functions\.bootstrap-super-admin\][\s\S]*verify_jwt\s*=\s*false/);
    expect(toml).toMatch(/\[functions\.prayer-times-cache\][\s\S]*verify_jwt\s*=\s*false/);

    const bootstrapFn = fs.readFileSync(
      path.join(ROOT, "supabase", "functions", "bootstrap-super-admin", "index.ts"),
      "utf8"
    );
    expect(bootstrapFn).toContain("SUPER_ADMIN_BOOTSTRAP_SECRET");
    expect(bootstrapFn).toContain("if (!configuredSecret)");
    expect(bootstrapFn).toContain("constantTimeSecretMatch");
    expect(bootstrapFn).toContain("SHA-256");
  });
});
