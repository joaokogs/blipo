import "server-only";

import { eq } from "drizzle-orm";
import { redirect } from "next/navigation";

import { db } from "@/db/client";
import { profiles, stalls } from "@/db/schema";

import { isRecoveryEligible } from "./access";
import { createSupabaseRecoveryClient } from "./supabase/recovery";
import { createSupabaseServerClient } from "./supabase/server";

export type SessionUser = {
  id: string;
  email: string;
  role: "admin" | "stall";
  stallId: string | null;
  stallName: string | null;
  stallCategory: string | null;
  stallEnabled: boolean;
  mustChangePassword: boolean;
};

async function getSessionProfile(userId: string) {
  const [row] = await db()
    .select({
      id: profiles.id,
      email: profiles.email,
      role: profiles.role,
      stallId: profiles.stallId,
      stallName: stalls.name,
      stallCategory: stalls.category,
      stallEnabled: stalls.enabled,
      mustChangePassword: profiles.mustChangePassword,
    })
    .from(profiles)
    .leftJoin(stalls, eq(profiles.stallId, stalls.id))
    .where(eq(profiles.id, userId))
    .limit(1);

  return row ?? null;
}

export async function getSessionUser(): Promise<SessionUser | null> {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) {
    return null;
  }

  const row = await getSessionProfile(user.id);

  if (!row) {
    return null;
  }

  return {
    id: row.id,
    email: row.email,
    role: row.role,
    stallId: row.stallId,
    stallName: row.stallName,
    stallCategory: row.stallCategory,
    stallEnabled: row.stallEnabled ?? false,
    mustChangePassword: row.mustChangePassword,
  };
}

/**
 * Valida a sessão temporária criada pelo link de recuperação. A conta precisa
 * ter perfil Blipo e, quando for barraca, estar habilitada. O primeiro acesso
 * pendente não bloqueia: a redefinição também libera a senha definitiva.
 */
export async function getRecoverySessionUser(): Promise<SessionUser | null> {
  const supabase = await createSupabaseRecoveryClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) {
    return null;
  }

  const row = await getSessionProfile(user.id);

  if (!row || !isRecoveryEligible(row)) {
    return null;
  }

  return {
    id: row.id,
    email: row.email,
    role: row.role,
    stallId: row.stallId,
    stallName: row.stallName,
    stallCategory: row.stallCategory,
    stallEnabled: row.stallEnabled ?? false,
    mustChangePassword: row.mustChangePassword,
  };
}

export function validateNewPassword(
  password: string,
  confirm: string,
): string | null {
  if (password.length < 8) {
    return "A senha definitiva precisa ter pelo menos 8 caracteres.";
  }

  if (password !== confirm) {
    return "As senhas não conferem.";
  }

  return null;
}

export async function requireUser(): Promise<SessionUser> {
  const user = await getSessionUser();

  if (!user) {
    redirect("/login?erro=sessao");
  }

  return user;
}

export async function requireAdmin(): Promise<SessionUser> {
  const user = await getSessionUser();

  if (!user) {
    redirect("/login?perfil=admin&erro=sessao");
  }

  if (user.role !== "admin") {
    redirect("/painel");
  }

  return user;
}

export async function requireStallUser(): Promise<SessionUser> {
  const user = await requireUser();

  if (user.role !== "stall") {
    redirect("/admin/acessos");
  }

  if (!user.stallEnabled) {
    redirect("/login?erro=desabilitado");
  }

  if (user.mustChangePassword) {
    redirect("/primeiro-acesso");
  }

  return user;
}

export async function requirePasswordChange(): Promise<SessionUser> {
  const user = await requireUser();

  if (user.role !== "stall") {
    redirect("/admin/acessos");
  }

  if (!user.stallEnabled) {
    redirect("/login?erro=desabilitado");
  }

  if (!user.mustChangePassword) {
    redirect("/painel");
  }

  return user;
}
