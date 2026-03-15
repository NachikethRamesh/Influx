/**
 * Supabase client helpers for server-side operations.
 */

import { createClient } from "@supabase/supabase-js";
import { getSupabaseEnv } from "@/shared/config/env";

// Create server-side admin client for trusted backend database operations.
export function createSupabaseAdminClient() {
  const env = getSupabaseEnv();
  if (!env.configured) {
    throw new Error("Supabase environment variables are not fully configured.");
  }

  return createClient(env.url, env.serviceRoleKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}

// Create Supabase client used for auth token verification.
export function createSupabaseAuthClient() {
  const env = getSupabaseEnv();
  if (!env.configured) {
    throw new Error("Supabase environment variables are not fully configured.");
  }

  return createClient(env.url, env.anonKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}
