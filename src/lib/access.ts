import "server-only";

import { and, desc, eq, max, sql } from "drizzle-orm";

import { db } from "@/db/client";
import { accessEvents, profiles, stalls } from "@/db/schema";

import type { AccessGrant, AccessRow } from "./action-types";
import { getPasswordStatus } from "./format";
import { sendTempPasswordEmail } from "./email";
import { supabaseAdmin } from "./supabase/admin";
import { generateTempPassword } from "./temp-password";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export class AccessError extends Error {}

export async function listAccessRows(): Promise<AccessRow[]> {
  const rows = await db()
    .select({
      stallId: stalls.id,
      stallName: stalls.name,
      category: stalls.category,
      enabled: stalls.enabled,
      email: profiles.email,
      mustChangePassword: profiles.mustChangePassword,
      lastAccessAt: profiles.lastAccessAt,
    })
    .from(stalls)
    .leftJoin(
      profiles,
      and(eq(profiles.stallId, stalls.id), eq(profiles.role, "stall")),
    )
    .orderBy(stalls.name);

  const lastSends = await db()
    .select({
      stallId: accessEvents.stallId,
      lastSentAt: max(accessEvents.createdAt),
    })
    .from(accessEvents)
    .where(eq(accessEvents.kind, "temp_password_sent"))
    .groupBy(accessEvents.stallId);

  const sendMap = new Map(lastSends.map((send) => [send.stallId, send.lastSentAt]));

  return rows.map((row) => {
    const hasAccess = Boolean(row.email);
    const lastSentAt = sendMap.get(row.stallId) ?? null;

    return {
      stallId: row.stallId,
      stallName: row.stallName,
      category: row.category,
      enabled: row.enabled,
      email: row.email,
      mustChangePassword: row.mustChangePassword ?? false,
      lastAccessAt: row.lastAccessAt?.toISOString() ?? null,
      lastSentAt: lastSentAt?.toISOString() ?? null,
      status: getPasswordStatus({
        hasAccess,
        mustChangePassword: row.mustChangePassword ?? false,
      }),
    };
  });
}

export async function getProfileForLogin(userId: string) {
  const [row] = await db()
    .select({
      id: profiles.id,
      email: profiles.email,
      role: profiles.role,
      stallId: profiles.stallId,
      stallName: stalls.name,
      stallEnabled: stalls.enabled,
      mustChangePassword: profiles.mustChangePassword,
    })
    .from(profiles)
    .leftJoin(stalls, eq(profiles.stallId, stalls.id))
    .where(eq(profiles.id, userId))
    .limit(1);

  return row ?? null;
}

export async function touchLogin(input: {
  userId: string;
  email: string;
  stallId: string | null;
}) {
  const now = new Date();

  await db()
    .update(profiles)
    .set({ lastAccessAt: now, updatedAt: now })
    .where(eq(profiles.id, input.userId));

  await db().insert(accessEvents).values({
    stallId: input.stallId,
    actorId: input.userId,
    email: input.email,
    kind: "login",
  });
}

export async function createStall(input: {
  name: string;
  category: string;
}): Promise<{ id: string; name: string }> {
  const name = input.name.trim();
  const category = input.category.trim();

  if (name.length < 2) {
    throw new AccessError("Informe o nome da barraca.");
  }

  try {
    const [stall] = await db()
      .insert(stalls)
      .values({ name, category: category || null })
      .returning({ id: stalls.id, name: stalls.name });

    return stall;
  } catch (error) {
    if (error instanceof Error && error.message.includes("duplicate key")) {
      throw new AccessError("Já existe uma barraca com esse nome.");
    }

    throw error;
  }
}

async function findAuthUserByEmail(email: string) {
  const admin = supabaseAdmin();

  for (let page = 1; page <= 20; page += 1) {
    const { data, error } = await admin.auth.admin.listUsers({
      page,
      perPage: 200,
    });

    if (error) {
      throw new AccessError(`Não foi possível consultar usuários: ${error.message}`);
    }

    const found = data.users.find(
      (user) => user.email?.toLowerCase() === email,
    );

    if (found) {
      return found;
    }

    if (data.users.length < 200) {
      return null;
    }
  }

  return null;
}

export async function grantAccess(input: {
  actorId: string;
  stallId: string;
  email: string;
}): Promise<AccessGrant> {
  const email = input.email.trim().toLowerCase();

  if (!EMAIL_RE.test(email)) {
    throw new AccessError("Informe um e-mail válido.");
  }

  const [stall] = await db()
    .select()
    .from(stalls)
    .where(eq(stalls.id, input.stallId))
    .limit(1);

  if (!stall) {
    throw new AccessError("Barraca não encontrada.");
  }

  const [current] = await db()
    .select()
    .from(profiles)
    .where(eq(profiles.stallId, stall.id))
    .limit(1);

  const [byEmail] = await db()
    .select()
    .from(profiles)
    .where(sql`lower(${profiles.email}) = ${email}`)
    .limit(1);

  if (byEmail && byEmail.id !== current?.id) {
    if (byEmail.role === "admin") {
      throw new AccessError("Este e-mail pertence à organização do festival.");
    }

    throw new AccessError("Este e-mail já está em uso por outra barraca.");
  }

  const password = generateTempPassword();
  const admin = supabaseAdmin();

  let userId: string;

  if (current) {
    userId = current.id;

    const { error } = await admin.auth.admin.updateUserById(userId, {
      email,
      password,
      email_confirm: true,
      ban_duration: "none",
      user_metadata: { stall_name: stall.name },
    });

    if (error) {
      throw new AccessError(`Não foi possível atualizar o acesso: ${error.message}`);
    }
  } else if (byEmail) {
    userId = byEmail.id;

    const { error } = await admin.auth.admin.updateUserById(userId, {
      password,
      email_confirm: true,
      ban_duration: "none",
      user_metadata: { stall_name: stall.name },
    });

    if (error) {
      throw new AccessError(`Não foi possível atualizar o acesso: ${error.message}`);
    }
  } else {
    const { data, error } = await admin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { stall_name: stall.name },
    });

    if (error || !data.user) {
      const existing = await findAuthUserByEmail(email);

      if (!existing) {
        throw new AccessError(`Não foi possível criar o acesso: ${error?.message ?? "erro desconhecido"}`);
      }

      userId = existing.id;

      const { error: updateError } = await admin.auth.admin.updateUserById(userId, {
        password,
        email_confirm: true,
        ban_duration: "none",
        user_metadata: { stall_name: stall.name },
      });

      if (updateError) {
        throw new AccessError(`Não foi possível atualizar o acesso: ${updateError.message}`);
      }
    } else {
      userId = data.user.id;
    }
  }

  const now = new Date();

  await db().transaction(async (tx) => {
    if (current) {
      await tx
        .update(profiles)
        .set({
          email,
          stallId: stall.id,
          role: "stall",
          mustChangePassword: true,
          updatedAt: now,
        })
        .where(eq(profiles.id, userId));
    } else if (byEmail) {
      await tx
        .update(profiles)
        .set({
          email,
          stallId: stall.id,
          role: "stall",
          mustChangePassword: true,
          updatedAt: now,
        })
        .where(eq(profiles.id, userId));
    } else {
      await tx.insert(profiles).values({
        id: userId,
        email,
        role: "stall",
        stallId: stall.id,
        mustChangePassword: true,
      });
    }

    await tx
      .update(stalls)
      .set({ enabled: true, updatedAt: now })
      .where(eq(stalls.id, stall.id));

    await tx.insert(accessEvents).values({
      stallId: stall.id,
      actorId: input.actorId,
      email,
      kind: "temp_password_sent",
    });
  });

  const emailResult = await sendTempPasswordEmail({
    to: email,
    stallName: stall.name,
    password,
  });

  return {
    stallName: stall.name,
    email,
    password,
    emailSent: emailResult.sent,
    emailError: emailResult.error,
  };
}

export async function setStallEnabled(input: {
  actorId: string;
  stallId: string;
  enabled: boolean;
}): Promise<void> {
  const [stall] = await db()
    .select()
    .from(stalls)
    .where(eq(stalls.id, input.stallId))
    .limit(1);

  if (!stall) {
    throw new AccessError("Barraca não encontrada.");
  }

  const now = new Date();

  await db().transaction(async (tx) => {
    await tx
      .update(stalls)
      .set({ enabled: input.enabled, updatedAt: now })
      .where(eq(stalls.id, stall.id));

    await tx.insert(accessEvents).values({
      stallId: stall.id,
      actorId: input.actorId,
      email: stall.name,
      kind: input.enabled ? "stall_enabled" : "stall_disabled",
    });
  });

  const [profile] = await db()
    .select({ id: profiles.id })
    .from(profiles)
    .where(eq(profiles.stallId, stall.id))
    .limit(1);

  if (profile) {
    try {
      await supabaseAdmin().auth.admin.updateUserById(profile.id, {
        ban_duration: input.enabled ? "none" : "876000h",
      });
    } catch (error) {
      console.error("[blipo] falha ao atualizar ban do usuário", error);
    }
  }
}

export async function getRecentAccessEvents(stallId: string, limit = 5) {
  return db()
    .select({
      id: accessEvents.id,
      kind: accessEvents.kind,
      email: accessEvents.email,
      createdAt: accessEvents.createdAt,
    })
    .from(accessEvents)
    .where(eq(accessEvents.stallId, stallId))
    .orderBy(desc(accessEvents.createdAt))
    .limit(limit);
}
