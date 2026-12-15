import type { SupabaseClient } from "@supabase/supabase-js";
import { supabase } from "./client";

/**
 * Untyped view of the client for tables/RPCs defined in repo migrations that
 * are not yet applied to the connected database (absent from generated types).
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const untypedSupabase = supabase as unknown as SupabaseClient<any, "public", any>;
