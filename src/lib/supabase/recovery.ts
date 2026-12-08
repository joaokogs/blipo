import "server-only";

import { createServerClient } from "@supabase/ssr";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";

import { supabasePublishableKey, supabaseUrl } from "@/lib/env";

/**
 * Sessão temporária do link de recuperação. Fica num cookie separado da sessão
 * normal do Blipo, só é enviada para /redefinir-senha e expira em 30 minutos.
 */
export const RECOVERY_COOKIE_NAME = "blipo-recovery";
export const RECOVERY_COOKIE_PATH = "/redefinir-senha";
export const RECOVERY_MAX_AGE_SECONDS = 30 * 60;

function supabaseConfig() {
  const url = supabaseUrl();
  const key = supabasePublishableKey();

  if (!url || !key) {
    throw new Error(
      "Supabase não configurado. Preencha NEXT_PUBLIC_SUPABASE_URL e NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY no .env.",
    );
  }

  return { url, key };
}

/**
 * Cliente isolado (sem cookies e sem persistência) usado apenas para pedir o
 * e-mail de recuperação. O fluxo é implicit porque o template consome
 * `token_hash` no callback, sem code verifier PKCE.
 */
export function createPasswordRecoveryClient(): SupabaseClient {
  const { url, key } = supabaseConfig();

  return createClient(url, key, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
      detectSessionInUrl: false,
      flowType: "implicit",
    },
  });
}

/**
 * Cliente SSR que lê e grava somente o cookie temporário de recuperação.
 * O SDK usa `cookieOptions.name` como storageKey e força 400 dias de maxAge
 * nas escritas; por isso o maxAge curto é reaplicado em `setAll`.
 */
export async function createSupabaseRecoveryClient() {
  const { url, key } = supabaseConfig();
  const cookieStore = await cookies();
  const secure = process.env.NODE_ENV === "production";

  return createServerClient(url, key, {
    cookieOptions: {
      name: RECOVERY_COOKIE_NAME,
      path: RECOVERY_COOKIE_PATH,
      httpOnly: true,
      sameSite: "lax",
      secure,
      maxAge: RECOVERY_MAX_AGE_SECONDS,
    },
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          for (const { name, value, options } of cookiesToSet) {
            cookieStore.set(name, value, {
              ...options,
              path: options.path ?? RECOVERY_COOKIE_PATH,
              httpOnly: true,
              sameSite: "lax",
              secure,
              maxAge: value ? RECOVERY_MAX_AGE_SECONDS : 0,
            });
          }
        } catch {
          // Server Components não podem escrever cookies; o link continua
          // válido até o maxAge curto e a limpeza acontece na Server Action.
        }
      },
    },
  });
}

type RecoveryClient = Awaited<ReturnType<typeof createSupabaseRecoveryClient>>;

export async function clearRecoverySession(supabase: RecoveryClient) {
  try {
    await supabase.auth.signOut({ scope: "local" });
  } catch (error) {
    console.error(
      "[blipo] falha ao encerrar sessão temporária de recuperação",
      error instanceof Error ? error.name : "erro desconhecido",
    );
  }
}
