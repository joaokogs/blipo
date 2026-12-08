import { redirect } from "next/navigation";
import type { NextRequest } from "next/server";

import { getProfileForLogin, isRecoveryEligible } from "@/lib/access";
import {
  clearRecoverySession,
  createSupabaseRecoveryClient,
} from "@/lib/supabase/recovery";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const INVALID_LINK = "/login?erro=convite";
const DISABLED_LINK = "/login?erro=desabilitado";
const INVALID_RECOVERY_LINK = "/redefinir-senha?erro=link";

type ServerClient = Awaited<ReturnType<typeof createSupabaseServerClient>>;
type LinkProfile = {
  id: string;
  email: string;
  role: "admin" | "stall";
  stallId: string | null;
  stallName: string | null;
  stallEnabled: boolean | null;
  mustChangePassword: boolean;
} | null;

async function clearSession(supabase: ServerClient) {
  try {
    await supabase.auth.signOut({ scope: "local" });
  } catch (error) {
    console.error(
      "[blipo] falha ao encerrar sessão inválida",
      error instanceof Error ? error.message : "erro desconhecido",
    );
  }
}

async function lookupProfile(userId: string): Promise<{
  profile: LinkProfile;
  failed: boolean;
}> {
  try {
    return { profile: await getProfileForLogin(userId), failed: false };
  } catch (dbError) {
    console.error(
      "[blipo] falha ao validar vínculo do link",
      dbError instanceof Error ? dbError.name : "erro desconhecido",
    );

    return { profile: null, failed: true };
  }
}

export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams;
  const error = searchParams.get("error");
  const errorCode = searchParams.get("error_code");
  const type = searchParams.get("type");
  const tokenHash = searchParams.get("token_hash");

  // Callback de links do Supabase Auth: convite legado e recuperação atual.
  // Qualquer outro parâmetro (inclusive destino de redirect) é ignorado.
  if (error || errorCode) {
    redirect(
      errorCode === "user_banned"
        ? DISABLED_LINK
        : type === "recovery"
          ? INVALID_RECOVERY_LINK
          : INVALID_LINK,
    );
  }

  if ((type !== "invite" && type !== "recovery") || !tokenHash) {
    redirect(type === "recovery" ? INVALID_RECOVERY_LINK : INVALID_LINK);
  }

  // Recuperação: cria apenas a sessão temporária, num cookie separado da sessão
  // normal, para o link servir somente para redefinir a senha no app.
  if (type === "recovery") {
    const supabase = await createSupabaseRecoveryClient();
    const { data, error: verifyError } = await supabase.auth.verifyOtp({
      token_hash: tokenHash,
      type: "recovery",
    });

    if (verifyError || !data.user) {
      if (verifyError) {
        console.error(
          "[blipo] falha ao validar link de recuperação",
          verifyError.code,
        );
      }

      await clearRecoverySession(supabase);
      redirect(INVALID_RECOVERY_LINK);
    }

    const { profile, failed } = await lookupProfile(data.user.id);

    if (failed || !profile || !isRecoveryEligible(profile)) {
      await clearRecoverySession(supabase);
      redirect(
        profile?.role === "stall" && profile.stallEnabled === false
          ? DISABLED_LINK
          : INVALID_RECOVERY_LINK,
      );
    }

    redirect("/redefinir-senha");
  }

  const supabase = await createSupabaseServerClient();
  const { data, error: verifyError } = await supabase.auth.verifyOtp({
    token_hash: tokenHash,
    type,
  });

  if (verifyError || !data.user) {
    if (verifyError) {
      console.error("[blipo] falha ao validar link de acesso", verifyError.code);
    }

    redirect(verifyError?.code === "user_banned" ? DISABLED_LINK : INVALID_LINK);
  }

  const { profile, failed } = await lookupProfile(data.user.id);

  if (
    failed ||
    !profile ||
    profile.role !== "stall" ||
    !profile.stallEnabled ||
    !profile.mustChangePassword
  ) {
    await clearSession(supabase);
    redirect(profile?.role === "stall" && profile.stallEnabled === false
      ? DISABLED_LINK
      : INVALID_LINK);
  }

  redirect("/primeiro-acesso");
}
