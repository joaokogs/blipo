"use server";

import { redirect } from "next/navigation";

import {
  AccessError,
  PasswordSaveError,
  findProfileForRecovery,
  getProfileForLogin,
  isRecoveryEligible,
  isValidEmail,
  saveDefinitivePassword,
  touchLogin,
} from "@/lib/access";
import type { AuthActionState } from "@/lib/action-types";
import { requirePasswordChange, validateNewPassword } from "@/lib/auth";
import { authConfirmUrl } from "@/lib/env";
import { supabaseAdmin } from "@/lib/supabase/admin";
import {
  clearRecoverySession,
  createPasswordRecoveryClient,
  createSupabaseRecoveryClient,
} from "@/lib/supabase/recovery";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function login(
  _previousState: AuthActionState,
  formData: FormData,
): Promise<AuthActionState> {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");

  if (!email || !password) {
    return { error: "Informe e-mail e senha." };
  }

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password,
  });

  if (error || !data.user) {
    if (error?.code === "email_not_confirmed") {
      return {
        error:
          "Seu e-mail ainda não foi confirmado. Peça à organização para enviar um novo link de acesso.",
      };
    }

    return { error: "E-mail ou senha inválidos." };
  }

  const profile = await getProfileForLogin(data.user.id);

  if (!profile) {
    await supabase.auth.signOut();
    return { error: "Este usuário não tem acesso ao painel. Fale com a organização." };
  }

  if (profile.role === "stall") {
    if (!profile.stallEnabled) {
      await supabase.auth.signOut();
      return {
        error: "Acesso desabilitado pela organização do festival.",
      };
    }

    if (profile.mustChangePassword) {
      await touchLogin({
        userId: profile.id,
        email: profile.email,
        stallId: profile.stallId,
      });

      redirect("/primeiro-acesso");
    }

    await touchLogin({
      userId: profile.id,
      email: profile.email,
      stallId: profile.stallId,
    });

    redirect("/painel");
  }

  await touchLogin({
    userId: profile.id,
    email: profile.email,
    stallId: null,
  });

  redirect("/admin/acessos");
}

export async function changePassword(
  _previousState: AuthActionState,
  formData: FormData,
): Promise<AuthActionState> {
  const user = await requirePasswordChange();

  const password = String(formData.get("password") ?? "");
  const confirm = String(formData.get("confirm") ?? "");
  const validation = validateNewPassword(password, confirm);

  if (validation) {
    return { error: validation };
  }

  const supabase = await createSupabaseServerClient();

  try {
    await saveDefinitivePassword({
      supabase,
      userId: user.id,
      password,
      requirePendingChange: true,
    });
  } catch (error) {
    if (error instanceof AccessError) {
      return { error: error.message };
    }

    console.error(
      "[blipo] falha ao definir senha",
      error instanceof PasswordSaveError
        ? `auth atualizado: ${error.authUpdated}`
        : "erro desconhecido",
    );

    return {
      error:
        error instanceof PasswordSaveError && error.authUpdated
          ? "A senha mudou, mas não foi possível liberar o painel. Tente novamente com uma senha diferente."
          : "Não foi possível salvar a senha. Tente novamente.",
    };
  }

  try {
    const {
      data: { session },
    } = await supabase.auth.getSession();

    if (session?.access_token) {
      await supabaseAdmin().auth.admin.signOut(session.access_token, "others");
    }
  } catch (signOutError) {
    console.error("[blipo] falha ao encerrar outras sessões", signOutError);
  }

  redirect("/painel");
}

/**
 * Pede ao Supabase o e-mail de recuperação. Só envia para contas com perfil
 * Blipo (admin ou barraca habilitada), mas a resposta é sempre a mesma para não
 * revelar se o e-mail existe. E-mail, token e senha nunca vão para logs.
 */
export async function requestPasswordReset(
  _previousState: AuthActionState,
  formData: FormData,
): Promise<AuthActionState> {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();

  if (!isValidEmail(email)) {
    return { error: "Informe um e-mail válido." };
  }

  const success: AuthActionState = {
    success:
      "Se este e-mail estiver cadastrado no Blipo, enviamos um link para redefinir a senha. Confira também a caixa de spam.",
  };

  try {
    const profile = await findProfileForRecovery(email);

    if (!profile || !isRecoveryEligible(profile)) {
      return success;
    }

    const supabase = createPasswordRecoveryClient();
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: authConfirmUrl(),
    });

    if (error) {
      console.error(
        "[blipo] falha ao solicitar redefinição de senha",
        error.code ?? error.status,
      );
    }
  } catch (error) {
    console.error(
      "[blipo] falha ao solicitar redefinição de senha",
      error instanceof Error ? error.name : "erro desconhecido",
    );
  }

  return success;
}

/**
 * Conclui a redefinição usando a sessão temporária criada pelo link. A sessão
 * normal do Blipo não é tocada: o cookie de recuperação tem nome, path e prazo
 * próprios e é apagado ao final, sem autenticar o painel.
 */
export async function resetPassword(
  _previousState: AuthActionState,
  formData: FormData,
): Promise<AuthActionState> {
  const password = String(formData.get("password") ?? "");
  const confirm = String(formData.get("confirm") ?? "");
  const validation = validateNewPassword(password, confirm);

  if (validation) {
    return { error: validation };
  }

  const supabase = await createSupabaseRecoveryClient();
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user) {
    await clearRecoverySession(supabase);

    return {
      error:
        "O link de redefinição é inválido ou expirou. Peça um novo link em “Esqueci minha senha”.",
    };
  }

  let profile: Awaited<ReturnType<typeof getProfileForLogin>> | null = null;
  let lookupFailed = false;

  try {
    profile = await getProfileForLogin(user.id);
  } catch (lookupError) {
    lookupFailed = true;
    console.error(
      "[blipo] falha ao validar perfil da redefinição",
      lookupError instanceof Error ? lookupError.name : "erro desconhecido",
    );
  }

  if (lookupFailed) {
    return {
      error: "Não foi possível validar o acesso agora. Tente novamente.",
    };
  }

  if (!profile || !isRecoveryEligible(profile)) {
    await clearRecoverySession(supabase);

    return {
      error:
        "O link de redefinição é inválido ou expirou. Peça um novo link em “Esqueci minha senha”.",
    };
  }

  try {
    await saveDefinitivePassword({
      supabase,
      userId: user.id,
      password,
      requirePendingChange: false,
    });
  } catch (error) {
    if (error instanceof AccessError) {
      return { error: error.message };
    }

    console.error(
      "[blipo] falha ao redefinir senha",
      error instanceof PasswordSaveError
        ? `auth atualizado: ${error.authUpdated}`
        : "erro desconhecido",
    );

    return {
      error:
        error instanceof PasswordSaveError && error.authUpdated
          ? "A senha foi alterada, mas não foi possível concluir a liberação. Tente novamente."
          : "Não foi possível definir a nova senha. Tente novamente.",
    };
  }

  try {
    const {
      data: { session },
    } = await supabase.auth.getSession();

    if (session?.access_token) {
      await supabaseAdmin().auth.admin.signOut(session.access_token, "others");
    }
  } catch (signOutError) {
    console.error("[blipo] falha ao encerrar outras sessões", signOutError);
  }

  await clearRecoverySession(supabase);

  redirect("/login?senha=alterada");
}

export async function logout(): Promise<void> {
  const supabase = await createSupabaseServerClient();
  await supabase.auth.signOut();
  redirect("/login");
}
