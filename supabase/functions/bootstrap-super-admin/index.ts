import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

function jsonResponse(payload: unknown, status = 200) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  if (req.method !== "POST") {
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

    // Check atomically whether any active Master Super Admin already exists
    const { data: existingSuperAdmins, error: checkErr } = await adminClient
      .from("profiles")
      .select("id")
      .eq("is_super_admin", true)
      .eq("is_active", true)
      .limit(1);

    if (checkErr) {
      return jsonResponse({ error: checkErr.message }, 500);
    }

    if ((existingSuperAdmins?.length ?? 0) > 0) {
      return jsonResponse(
        { error: "A Master Super Admin account has already been initialized. Sign in with your existing Super Admin credentials." },
        409
      );
    }

    const body = await req.json();
    const fullName = String(body.fullName ?? "").trim();
    const email = String(body.email ?? "").trim().toLowerCase();
    const username = String(body.username ?? email.split("@")[0] ?? "")
      .trim()
      .toLowerCase()
      .replace(/^@+/, "");
    const password = String(body.password ?? "");
    const bootstrapSecret = String(body.bootstrapSecret ?? "").trim();
    const universityId = String(body.universityId ?? "astu").trim() || "astu";
    const gender = body.gender === "female" ? "female" : "male";

    if (configuredSecret && bootstrapSecret !== configuredSecret) {
      return jsonResponse({ error: "Invalid bootstrap authorization secret." }, 403);
    }

    if (fullName.length < 3) {
      return jsonResponse({ error: "Enter a full name (at least 3 characters)." }, 400);
    }
    if (!email.includes("@")) {
      return jsonResponse({ error: "Enter a valid email address." }, 400);
    }
    if (!/^[a-z0-9_.-]{3,32}$/.test(username)) {
      return jsonResponse({ error: "Username must be 3–32 letters, numbers, dots, underscores, or hyphens." }, 400);
    }
    if (password.length < 10) {
      return jsonResponse({ error: "Master Super Admin password must be at least 10 characters long." }, 400);
    }

    const { data: createdAuth, error: createErr } = await adminClient.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { full_name: fullName },
    });

    if (createErr || !createdAuth.user) {
      return jsonResponse({ error: createErr?.message ?? "Failed to create Master Super Admin user." }, 400);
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
      university_id: universityId,
      department: "Main Sector Administration",
      batch_year: "5th year",
      is_verified: true,
      is_active: true,
      is_super_admin: true,
    });

    if (profileErr) {
      await adminClient.auth.admin.deleteUser(userId);
      return jsonResponse({ error: profileErr.message }, 500);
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
      meta: { username, email, universityId },
    });

    return jsonResponse({
      ok: true,
      userId,
      email,
      username,
    });
  } catch (err) {
    return jsonResponse(
      { error: err instanceof Error ? err.message : "Failed to initialize Master Super Admin." },
      500
    );
  }
});
