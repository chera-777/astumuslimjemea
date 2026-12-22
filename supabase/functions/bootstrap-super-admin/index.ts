import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient, type SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
};

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function jsonResponse(payload: unknown, status = 200) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

async function resolveUniversityUuid(
  adminClient: SupabaseClient,
  rawUniversityId: string
): Promise<string | null> {
  const trimmed = rawUniversityId.trim();
  if (UUID_REGEX.test(trimmed)) {
    const { data } = await adminClient
      .from("universities")
      .select("id")
      .eq("id", trimmed)
      .maybeSingle();
    if (data?.id) return data.id as string;
  }

  const lookupShort = (trimmed || "ASTU").toUpperCase();
  const { data: matched } = await adminClient
    .from("universities")
    .select("id")
    .ilike("short_name", lookupShort)
    .limit(1)
    .maybeSingle();
  if (matched?.id) return matched.id as string;

  const { data: fallback } = await adminClient
    .from("universities")
    .select("id")
    .order("created_at", { ascending: true })
    .limit(1)
    .maybeSingle();

  return (fallback?.id as string | undefined) ?? null;
}

async function constantTimeSecretMatch(provided: string, expected: string): Promise<boolean> {
  if (!provided || !expected) return false;
  const encoder = new TextEncoder();
  const [hashA, hashB] = await Promise.all([
    crypto.subtle.digest("SHA-256", encoder.encode(provided)),
    crypto.subtle.digest("SHA-256", encoder.encode(expected)),
  ]);
  const bytesA = new Uint8Array(hashA);
  const bytesB = new Uint8Array(hashB);
  if (bytesA.length !== bytesB.length) return false;
  let diff = 0;
  for (let i = 0; i < bytesA.length; i += 1) {
    diff |= bytesA[i] ^ bytesB[i];
  }
  return diff === 0;
}

async function checkBootstrapReadiness(
  adminClient: SupabaseClient,
  configuredSecret: string
) {
  const secretConfigured = configuredSecret.length > 0;
  const { data: existingSuperAdmins, error: checkErr } = await adminClient
    .from("profiles")
    .select("id")
    .eq("is_super_admin", true)
    .eq("is_active", true)
    .limit(1);

  if (checkErr) {
    const schemaMissing =
      checkErr.message.includes("does not exist") ||
      checkErr.code === "42703" ||
      checkErr.code === "42P01";
    return {
      schemaReady: !schemaMissing,
      hasSuperAdmin: false,
      secretRequired: true,
      secretConfigured,
      error: schemaMissing
        ? "Database schema is missing required Master Super Admin columns (profiles.is_super_admin / profiles.is_active). Run `supabase db push` with the latest migrations before initializing."
        : checkErr.message,
      status: schemaMissing ? 503 : 500,
    };
  }

  return {
    schemaReady: true,
    hasSuperAdmin: (existingSuperAdmins?.length ?? 0) > 0,
    secretRequired: true,
    secretConfigured,
    error: null,
    status: 200,
  };
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  if (req.method !== "POST" && req.method !== "GET") {
    return jsonResponse({ error: "Method not allowed." }, 405);
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
    const configuredSecret = (Deno.env.get("SUPER_ADMIN_BOOTSTRAP_SECRET") ?? "").trim();

    if (!supabaseUrl || !serviceKey) {
      return jsonResponse({ error: "Server auth configuration missing." }, 500);
    }

    const adminClient = createClient(supabaseUrl, serviceKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });

    if (req.method === "GET") {
      const readiness = await checkBootstrapReadiness(adminClient, configuredSecret);
      return jsonResponse(readiness, readiness.status);
    }

    let body: Record<string, unknown> = {};
    try {
      body = (await req.json()) as Record<string, unknown>;
    } catch {
      body = {};
    }

    if (body.action === "status") {
      const readiness = await checkBootstrapReadiness(adminClient, configuredSecret);
      return jsonResponse(readiness, readiness.status);
    }

    const readiness = await checkBootstrapReadiness(adminClient, configuredSecret);
    if (!readiness.schemaReady || readiness.error) {
      return jsonResponse({ error: readiness.error, schemaReady: readiness.schemaReady }, readiness.status);
    }

    if (!configuredSecret) {
      return jsonResponse(
        {
          error:
            "Master Super Admin setup is locked: SUPER_ADMIN_BOOTSTRAP_SECRET is not configured in Supabase Edge Function secrets.",
        },
        503
      );
    }

    if (readiness.hasSuperAdmin) {
      return jsonResponse(
        {
          error:
            "A Master Super Admin account has already been initialized. Sign in with your existing Super Admin credentials.",
        },
        409
      );
    }

    const fullName = String(body.fullName ?? "").trim();
    const email = String(body.email ?? "").trim().toLowerCase();
    const username = String(body.username ?? email.split("@")[0] ?? "")
      .trim()
      .toLowerCase()
      .replace(/^@+/, "");
    const password = String(body.password ?? "");
    const bootstrapSecret = String(body.bootstrapSecret ?? "").trim();
    const rawUniversityId = String(body.universityId ?? "ASTU").trim() || "ASTU";
    const gender = body.gender === "female" ? "female" : "male";

    if (!(await constantTimeSecretMatch(bootstrapSecret, configuredSecret))) {
      return jsonResponse({ error: "Invalid bootstrap authorization secret." }, 403);
    }

    if (fullName.length < 3) {
      return jsonResponse({ error: "Enter a full name (at least 3 characters)." }, 400);
    }
    if (!email.includes("@")) {
      return jsonResponse({ error: "Enter a valid email address." }, 400);
    }
    if (!/^[a-z0-9_.-]{3,32}$/.test(username)) {
      return jsonResponse(
        { error: "Username must be 3–32 letters, numbers, dots, underscores, or hyphens." },
        400
      );
    }
    if (password.length < 10) {
      return jsonResponse(
        { error: "Master Super Admin password must be at least 10 characters long." },
        400
      );
    }

    const resolvedUniversityUuid = await resolveUniversityUuid(adminClient, rawUniversityId);
    if (!resolvedUniversityUuid) {
      return jsonResponse(
        { error: "No registered university record found. Seed `public.universities` first." },
        503
      );
    }

    const { data: createdAuth, error: createErr } = await adminClient.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { full_name: fullName },
    });

    if (createErr || !createdAuth.user) {
      return jsonResponse(
        { error: createErr?.message ?? "Failed to create Master Super Admin user." },
        400
      );
    }

    const userId = createdAuth.user.id;

    // Double-check race lock immediately before elevating profile
    const { data: raceCheck } = await adminClient
      .from("profiles")
      .select("id")
      .eq("is_super_admin", true)
      .eq("is_active", true)
      .limit(1);

    if ((raceCheck?.length ?? 0) > 0) {
      await adminClient.auth.admin.deleteUser(userId);
      return jsonResponse({ error: "Another Master Super Admin setup completed first." }, 409);
    }

    const { error: profileErr } = await adminClient.from("profiles").upsert({
      id: userId,
      full_name: fullName,
      username,
      gender,
      university_id: resolvedUniversityUuid,
      department: "Main Sector Administration",
      batch_year: "5th year",
      is_verified: true,
      is_active: true,
      is_super_admin: true,
    });

    if (profileErr) {
      await adminClient.auth.admin.deleteUser(userId);
      const status = profileErr.code === "23505" ? 409 : 500;
      const message =
        profileErr.code === "23505"
          ? "That @username is already in use. Choose a different Master Super Admin username."
          : profileErr.message;
      return jsonResponse({ error: message }, status);
    }

    const { error: rolesErr } = await adminClient.from("user_roles").upsert(
      [
        { user_id: userId, role: "admin" },
        { user_id: userId, role: "amir" },
        { user_id: userId, role: "committee" },
        { user_id: userId, role: "student" },
      ],
      { onConflict: "user_id,role" }
    );

    if (rolesErr) {
      await adminClient.auth.admin.deleteUser(userId);
      return jsonResponse({ error: rolesErr.message }, 500);
    }

    await adminClient.from("audit_log").insert({
      actor_id: userId,
      action: "bootstrap_master_super_admin",
      target_type: "profile",
      target_id: userId,
      meta: { username, email, universityId: resolvedUniversityUuid },
    });

    return jsonResponse({
      ok: true,
      userId,
      email,
      username,
      universityId: resolvedUniversityUuid,
    });
  } catch (err) {
    return jsonResponse(
      { error: err instanceof Error ? err.message : "Failed to initialize Master Super Admin." },
      500
    );
  }
});
