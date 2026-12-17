import { createClient } from "@supabase/supabase-js";
import { env } from "./env";

/**
 * Supabase is used on the server for two things only: checking passwords and storing photos.
 * With a signed-in admin's token, Supabase applies that admin's rights to the request.
 */
export const supabase = (accessToken?: string) =>
  createClient(env("SUPABASE_URL"), env("SUPABASE_PUBLISHABLE_KEY"), {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    ...(accessToken ? { global: { headers: { Authorization: `Bearer ${accessToken}` } } } : {}),
  });
