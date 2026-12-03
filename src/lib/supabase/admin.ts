import "server-only";

import { createClient, type SupabaseClient } from "@supabase/supabase-js";

import { supabaseSecretKey, supabaseUrl } from "@/lib/env";

const globalForSupabase = globalThis as unknown as {
  blipoSupabaseAdmin?: SupabaseClient;
};

export function supabaseAdmin(): SupabaseClient {
  const url = supabaseUrl();
  const key = supabaseSecretKey();

  if (!url || !key) {
    throw new Error(
      "Supabase admin não configurado. Preencha NEXT_PUBLIC_SUPABASE_URL e SUPABASE_SECRET_KEY no .env.",
    );
  }

  if (!globalForSupabase.blipoSupabaseAdmin) {
    globalForSupabase.blipoSupabaseAdmin = createClient(url, key, {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
        detectSessionInUrl: false,
      },
    });
  }

  return globalForSupabase.blipoSupabaseAdmin;
}
