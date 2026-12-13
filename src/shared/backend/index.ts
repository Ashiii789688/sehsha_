import { createClient } from "@supabase/supabase-js";
import { mockBackend } from "./mock";
import { createSupabaseBackend } from "./supabase";
import type { Backend } from "./types";

// The one switch between mock data and the real database: add the two Supabase values to
// .env and the whole site uses Supabase. Nothing else needs to change.
const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

export const isMock = !(url && key);
export const backend: Backend =
  url && key ? createSupabaseBackend(createClient(url, key)) : mockBackend;
