"use server";

import { eq } from "drizzle-orm";
import { redirect } from "next/navigation";

import { db } from "@/db/client";
import { accessEvents, profiles } from "@/db/schema";
import { getProfileForLogin, touchLogin } from "@/lib/access";
import type { AuthActionState } from "@/lib/action-types";
import { requirePasswordChange } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";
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

  if (password.length < 8) {
    return { error: "A senha definitiva precisa ter pelo menos 8 caracteres." };
  }

  if (password !== confirm) {
    return { error: "As senhas não conferem." };
  }

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.updateUser({ password });

  if (error) {
    return { error: `Não foi possível salvar a senha: ${error.message}` };
  }

  const now = new Date();

  await db()
    .update(profiles)
    .set({
      mustChangePassword: false,
      lastAccessAt: now,
      updatedAt: now,
    })
    .where(eq(profiles.id, user.id));

  await db().insert(accessEvents).values({
    stallId: user.stallId,
    actorId: user.id,
    email: user.email,
    kind: "password_changed",
  });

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

export async function logout(): Promise<void> {
  const supabase = await createSupabaseServerClient();
  await supabase.auth.signOut();
  redirect("/login");
}
