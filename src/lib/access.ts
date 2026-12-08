import "server-only";

import { and, asc, desc, eq, inArray, max, or, sql } from "drizzle-orm";
import type { SupabaseClient, User } from "@supabase/supabase-js";

import { db } from "@/db/client";
import { accessEvents, profiles, stalls } from "@/db/schema";

import type { AccessGrant, AccessRow } from "./action-types";
import { sendAccessEmail } from "./email";
import { authConfirmUrl } from "./env";
import { getPasswordStatus } from "./format";
import { supabaseAdmin } from "./supabase/admin";
import { generateTempPassword } from "./temp-password";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Marcador confiável em app_metadata. Só reutilizamos uma conta Auth existente
 * quando ela foi criada/vinculada pelo Blipo para a mesma barraca.
 */
const STALL_MARKER = "blipo_stall_id";

export class AccessError extends Error {}

type IssuedAccessLinkGrant = {
  kind: "access_link";
  stallId: string;
  stallName: string;
  email: string;
  /**
   * Link nativo do Supabase Auth. Só existe em memória até o envio SMTP.
   * `null` quando a geração falhou: o perfil fica pendente para reenvio.
   */
  link: string | null;
};

type IssuedAccessGrant =
  | IssuedAccessLinkGrant
  | Extract<AccessGrant, { kind: "unchanged" }>;

/**
 * Falha inesperada ao concluir a troca de senha. `authUpdated` indica que o
 * Supabase Auth já aceitou a nova senha, mas a liberação no banco não terminou.
 */
export class PasswordSaveError extends Error {
  readonly authUpdated: boolean;

  constructor(authUpdated: boolean) {
    super("Não foi possível concluir a troca de senha.");
    this.authUpdated = authUpdated;
  }
}

export function isValidEmail(email: string): boolean {
  return EMAIL_RE.test(email);
}

export function isRecoveryEligible(profile: {
  role: "admin" | "stall";
  stallEnabled: boolean | null;
}): boolean {
  return (
    profile.role === "admin" ||
    (profile.role === "stall" && profile.stallEnabled === true)
  );
}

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
      email: accessEvents.email,
      lastSentAt: max(accessEvents.createdAt),
    })
    .from(accessEvents)
    .where(eq(accessEvents.kind, "temp_password_sent"))
    .groupBy(accessEvents.stallId, accessEvents.email);

  const sendMap = new Map(
    lastSends.map((send) => [
      `${send.stallId}:${send.email.toLowerCase()}`,
      send.lastSentAt,
    ]),
  );

  return rows.map((row) => {
    const hasAccess = Boolean(row.email);
    const lastSentAt = row.email
      ? (sendMap.get(`${row.stallId}:${row.email.toLowerCase()}`) ?? null)
      : null;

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

export async function findProfileForRecovery(email: string) {
  const [row] = await db()
    .select({
      role: profiles.role,
      stallEnabled: stalls.enabled,
    })
    .from(profiles)
    .leftJoin(stalls, eq(profiles.stallId, stalls.id))
    .where(sql`lower(${profiles.email}) = ${email}`)
    .limit(1);

  return row ?? null;
}

/**
 * Aplica a nova senha no Supabase Auth e libera o perfil no banco. Usado tanto
 * pela troca obrigatória do primeiro acesso quanto pela redefinição por link.
 * A ordem dos locks (barraca e depois perfil) acompanha issueAccess.
 */
export async function saveDefinitivePassword(input: {
  supabase: SupabaseClient;
  userId: string;
  password: string;
  requirePendingChange: boolean;
}): Promise<void> {
  let authUpdated = false;

  try {
    await db().transaction(async (tx) => {
      const [snapshot] = await tx
        .select()
        .from(profiles)
        .where(eq(profiles.id, input.userId))
        .limit(1);

      if (!snapshot) {
        throw new AccessError("Este usuário não tem acesso ao painel.");
      }

      if (snapshot.role === "stall") {
        if (!snapshot.stallId) {
          throw new AccessError(
            "Este usuário não está vinculado a uma barraca.",
          );
        }

        const [stall] = await tx
          .select({ enabled: stalls.enabled })
          .from(stalls)
          .where(eq(stalls.id, snapshot.stallId))
          .limit(1)
          .for("update");

        if (!stall?.enabled) {
          throw new AccessError(
            "Acesso desabilitado pela organização do festival.",
          );
        }
      }

      const [profile] = await tx
        .select()
        .from(profiles)
        .where(eq(profiles.id, input.userId))
        .limit(1)
        .for("update");

      if (!profile) {
        throw new AccessError("Este usuário não tem acesso ao painel.");
      }

      if (
        profile.role !== snapshot.role ||
        profile.stallId !== snapshot.stallId
      ) {
        throw new AccessError(
          "O vínculo deste acesso mudou durante a operação. Tente novamente.",
        );
      }

      if (
        input.requirePendingChange &&
        (profile.role !== "stall" || !profile.mustChangePassword)
      ) {
        throw new AccessError(
          "A troca de senha não está mais pendente. Entre novamente.",
        );
      }

      const { error } = await input.supabase.auth.updateUser({
        password: input.password,
      });

      if (error) {
        throw new AccessError("Não foi possível salvar a senha.");
      }

      authUpdated = true;
      const now = new Date();

      await tx
        .update(profiles)
        .set({
          mustChangePassword: false,
          lastAccessAt: now,
          updatedAt: now,
        })
        .where(eq(profiles.id, profile.id));

      await tx.insert(accessEvents).values({
        stallId: profile.stallId,
        actorId: profile.id,
        email: profile.email,
        kind: "password_changed",
      });
    });
  } catch (error) {
    if (error instanceof AccessError) {
      throw error;
    }

    throw new PasswordSaveError(authUpdated);
  }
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

async function getAuthUserById(userId: string): Promise<User | null> {
  const { data, error } = await supabaseAdmin().auth.admin.getUserById(userId);

  if (error) {
    if (error.status === 404) {
      return null;
    }

    throw new AccessError(`Não foi possível consultar o acesso: ${error.message}`);
  }

  return data.user ?? null;
}

function hasStallMarker(user: User, stallId: string) {
  return user.app_metadata?.[STALL_MARKER] === stallId;
}

/**
 * Garante uma conta Auth para o e-mail, nunca definindo senha: quem define a
 * senha própria é o link de convite/recuperação. Contas novas ficam sem senha
 * e não confirmadas, condição em que o convite do Supabase Auth funciona.
 */
async function ensureAuthUserForEmail(input: {
  email: string;
  stallId: string;
  stallName: string;
}): Promise<User> {
  const existing = await findAuthUserByEmail(input.email);

  if (existing) {
    if (!hasStallMarker(existing, input.stallId)) {
      throw new AccessError("Este e-mail já está em uso por outra conta.");
    }

    // Conta já vinculada a esta barraca mas sem perfil: reaproveitamos sem
    // tocar em senha nem confirmação, para o convite continuar válido.
    const { data, error } = await supabaseAdmin().auth.admin.updateUserById(
      existing.id,
      {
        ban_duration: "none",
        user_metadata: { stall_name: input.stallName },
        app_metadata: { [STALL_MARKER]: input.stallId },
      },
    );

    if (error || !data.user) {
      throw new AccessError(
        `Não foi possível atualizar o acesso: ${error?.message ?? "erro desconhecido"}`,
      );
    }

    return data.user;
  }

  const { data, error } = await supabaseAdmin().auth.admin.createUser({
    email: input.email,
    // Sem senha e sem confirmação: o convite nativo libera a definição da
    // senha própria antes do primeiro acesso ao painel.
    email_confirm: false,
    user_metadata: { stall_name: input.stallName },
    app_metadata: { [STALL_MARKER]: input.stallId },
  });

  if (!error && data.user) {
    return data.user;
  }

  // Corrida: outra requisição pode ter criado a conta entre a consulta e o create.
  const raced = await findAuthUserByEmail(input.email);

  if (raced && hasStallMarker(raced, input.stallId)) {
    const { data: updated, error: updateError } =
      await supabaseAdmin().auth.admin.updateUserById(raced.id, {
        ban_duration: "none",
        user_metadata: { stall_name: input.stallName },
        app_metadata: { [STALL_MARKER]: input.stallId },
      });

    if (updateError || !updated.user) {
      throw new AccessError(
        `Não foi possível atualizar o acesso: ${updateError?.message ?? "erro desconhecido"}`,
      );
    }

    return updated.user;
  }

  throw new AccessError(
    `Não foi possível criar o acesso: ${error?.message ?? "erro desconhecido"}`,
  );
}

function confirmLink(tokenHash: string, type: "invite" | "recovery"): string {
  const params = new URLSearchParams({ token_hash: tokenHash, type });

  return `${authConfirmUrl()}?${params.toString()}`;
}

function generatedLinkMatchesUser(input: {
  linkUser: User | null | undefined;
  user: User;
  email: string;
}): boolean {
  return (
    input.linkUser?.id === input.user.id &&
    input.linkUser.email?.toLowerCase() === input.email
  );
}

/**
 * Gera o link nativo do Supabase Auth para o mesmo usuário/e-mail já validado.
 * Convite funciona para contas ainda não confirmadas. Contas confirmadas
 * usam recovery, que abre a sessão temporária de definição de senha.
 *
 * Falha de geração não derruba a transação: retorna `null` para o perfil ficar
 * pendente e permitir reenviar. Só o token_hash fica na URL do callback; token
 * e link não vão para log, banco ou resposta ao navegador do admin.
 */
async function generateAccessLink(input: {
  user: User;
  email: string;
}): Promise<string | null> {
  const admin = supabaseAdmin();
  const redirectTo = authConfirmUrl();

  type LinkAttempt = {
    token: string | null;
    user: User | null;
    code: string | number | null;
  };

  async function attempt(type: "invite" | "recovery"): Promise<LinkAttempt> {
    try {
      const { data, error } = await admin.auth.admin.generateLink({
        type,
        email: input.email,
        options: { redirectTo },
      });

      if (error) {
        return {
          token: null,
          user: null,
          code: error.code ?? error.status ?? null,
        };
      }

      return {
        token: data?.properties?.hashed_token ?? null,
        user: data?.user ?? null,
        code: null,
      };
    } catch (error) {
      console.error(
        "[blipo] falha inesperada ao gerar link de acesso",
        error instanceof Error ? error.name : "erro desconhecido",
      );

      return { token: null, user: null, code: "exception" };
    }
  }

  let type: "invite" | "recovery" = input.user.email_confirmed_at
    ? "recovery"
    : "invite";
  let link = await attempt(type);

  if (
    type === "invite" &&
    (link.code === "email_exists" || link.code === "user_already_exists")
  ) {
    type = "recovery";
    link = await attempt(type);
  }

  if (
    link.token &&
    generatedLinkMatchesUser({
      linkUser: link.user,
      user: input.user,
      email: input.email,
    })
  ) {
    return confirmLink(link.token, type);
  }

  // Só o código/status vai para o log: nunca o e-mail, o token ou o link.
  console.error("[blipo] falha ao gerar link de acesso", {
    type,
    code: link.code,
  });

  return null;
}

async function issueAccess(input: {
  stallId: string;
  requestedEmail?: string;
}): Promise<IssuedAccessGrant> {
  return db().transaction(async (tx): Promise<IssuedAccessGrant> => {
    // Primeiro resolvemos o e-mail sem lock para descobrir se existe uma
    // barraca de origem a travar junto com o destino. Todo o estado é
    // revalidado depois que os locks são adquiridos.
    const [destinationSnapshot] = await tx
      .select()
      .from(stalls)
      .where(eq(stalls.id, input.stallId))
      .limit(1);

    if (!destinationSnapshot) {
      throw new AccessError("Barraca não encontrada.");
    }

    const [currentSnapshot] = await tx
      .select()
      .from(profiles)
      .where(
        and(
          eq(profiles.stallId, destinationSnapshot.id),
          eq(profiles.role, "stall"),
        ),
      )
      .limit(1);

    const email = (
      input.requestedEmail ?? currentSnapshot?.email
    )?.trim().toLowerCase();

    if (!email) {
      throw new AccessError(
        "Esta barraca ainda não tem um e-mail de responsável para enviar o link.",
      );
    }

    const [emailProfileSnapshot] = await tx
      .select({ stallId: profiles.stallId })
      .from(profiles)
      .where(sql`lower(${profiles.email}) = ${email}`)
      .limit(1);

    const stallIdsToLock = new Set<string>([destinationSnapshot.id]);

    if (
      emailProfileSnapshot?.stallId &&
      emailProfileSnapshot.stallId !== destinationSnapshot.id
    ) {
      stallIdsToLock.add(emailProfileSnapshot.stallId);
    }

    // Ordem determinística por id evita deadlock entre transferências e
    // habilitar/desabilitar concorrentes.
    const lockedStalls = await tx
      .select()
      .from(stalls)
      .where(inArray(stalls.id, [...stallIdsToLock]))
      .orderBy(asc(stalls.id))
      .for("update");

    const stallById = new Map(lockedStalls.map((row) => [row.id, row]));
    const stall = stallById.get(destinationSnapshot.id);

    if (!stall) {
      throw new AccessError("Barraca não encontrada.");
    }

    const lockedProfiles = await tx
      .select()
      .from(profiles)
      .where(
        or(
          and(eq(profiles.stallId, stall.id), eq(profiles.role, "stall")),
          sql`lower(${profiles.email}) = ${email}`,
        ),
      )
      .orderBy(asc(profiles.id))
      .for("update");

    const current =
      lockedProfiles.find(
        (row) => row.stallId === stall.id && row.role === "stall",
      ) ?? null;
    const emailProfile =
      lockedProfiles.find((row) => row.email.toLowerCase() === email) ?? null;

    const isReissue = input.requestedEmail === undefined;

    // A reemissão usa o e-mail do próprio perfil. Se ele mudou entre a leitura
    // inicial e o lock, abortamos para não sobrescrever o novo responsável.
    if (isReissue && (!current || current.email.toLowerCase() !== email)) {
      throw new AccessError(
        "O acesso desta barraca mudou durante a operação. Tente novamente.",
      );
    }

    const sameOwner = current?.email.toLowerCase() === email;

    if (current && sameOwner && !current.mustChangePassword) {
      if (isReissue) {
        throw new AccessError(
          "A senha definitiva já foi definida; não há link de primeiro acesso para reenviar.",
        );
      }

      return {
        kind: "unchanged",
        stallId: stall.id,
        stallName: stall.name,
        email,
      };
    }

    // Transferência: e-mail vinculado a outra barraca desabilitada. Mantemos o
    // mesmo Auth ID para preservar o acesso, mas o histórico de pedidos e
    // eventos continua na barraca de origem.
    let transferSource: (typeof lockedProfiles)[number] | null = null;

    if (emailProfile && !sameOwner) {
      if (emailProfile.role === "admin") {
        throw new AccessError(
          "Este e-mail pertence à organização do festival.",
        );
      }

      const sourceStall = emailProfile.stallId
        ? stallById.get(emailProfile.stallId)
        : undefined;

      if (!sourceStall) {
        throw new AccessError(
          emailProfile.stallId
            ? "O vínculo deste e-mail mudou durante a operação. Tente novamente."
            : "Este e-mail já está em uso por outra conta.",
        );
      }

      if (sourceStall.enabled) {
        throw new AccessError(
          "Este e-mail está vinculado a outra barraca ativa. Desabilite a barraca de origem antes de transferir o acesso.",
        );
      }

      if (current) {
        throw new AccessError(
          `Esta barraca já tem um responsável vinculado (${current.email}). Escolha uma barraca sem responsável para transferir este acesso.`,
        );
      }

      transferSource = emailProfile;
    }

    if (isReissue && !stall.enabled) {
      throw new AccessError("Habilite a barraca antes de reenviar o link.");
    }

    let authUser: User;

    if (current && sameOwner) {
      const linked = await getAuthUserById(current.id);

      if (!linked) {
        authUser = await ensureAuthUserForEmail({
          email,
          stallId: stall.id,
          stallName: stall.name,
        });

        await tx
          .update(profiles)
          .set({
            id: authUser.id,
            email,
            role: "stall",
            stallId: stall.id,
            mustChangePassword: true,
            lastAccessAt: null,
            updatedAt: new Date(),
          })
          .where(eq(profiles.id, current.id));
      } else {
        if (linked.email?.toLowerCase() !== email) {
          throw new AccessError(
            "O e-mail do perfil não corresponde à conta de acesso. Fale com o suporte.",
          );
        }

        // Reemissão para o mesmo dono: preserva a senha atual (definitiva ou
        // legada) e só garante vínculo/desbloqueio. O novo link não retorna
        // ao navegador nem é gravado.
        const { data, error } = await supabaseAdmin().auth.admin.updateUserById(
          linked.id,
          {
            ban_duration: "none",
            user_metadata: { stall_name: stall.name },
            // Contas legadas podem não ter o marcador; o vínculo por profile.id
            // já é confiável, então o completamos sem tocar na senha.
            app_metadata: { [STALL_MARKER]: stall.id },
          },
        );

        if (error || !data.user) {
          throw new AccessError(
            `Não foi possível preparar o acesso: ${error?.message ?? "erro desconhecido"}`,
          );
        }

        authUser = data.user;
      }
    } else if (transferSource) {
      const linked = await getAuthUserById(transferSource.id);

      if (linked) {
        if (linked.email?.toLowerCase() !== email) {
          throw new AccessError(
            "O e-mail do perfil não corresponde à conta de acesso. Fale com o suporte.",
          );
        }

        // Transferência: credencial aleatória interna invalida a senha antiga
        // da barraca de origem. Ela nunca é exibida nem gravada; o link de
        // recovery é o caminho para o dono definir a senha própria.
        const internalPassword = generateTempPassword();
        const { data, error } = await supabaseAdmin().auth.admin.updateUserById(
          linked.id,
          {
            password: internalPassword,
            email_confirm: true,
            app_metadata: {
              [STALL_MARKER]: stall.id,
            },
            user_metadata: { stall_name: stall.name },
            // Desbane mesmo que o destino já esteja habilitado.
            ban_duration: "none",
          },
        );

        if (error || !data.user) {
          throw new AccessError(
            `Não foi possível transferir o acesso: ${error?.message ?? "erro desconhecido"}`,
          );
        }

        authUser = data.user;
      } else {
        authUser = await ensureAuthUserForEmail({
          email,
          stallId: stall.id,
          stallName: stall.name,
        });
      }

      await tx
        .update(profiles)
        .set({
          id: authUser.id,
          email,
          role: "stall",
          stallId: stall.id,
          mustChangePassword: true,
          lastAccessAt: null,
          updatedAt: new Date(),
        })
        .where(eq(profiles.id, transferSource.id));
    } else {
      authUser = await ensureAuthUserForEmail({
        email,
        stallId: stall.id,
        stallName: stall.name,
      });

      const now = new Date();

      if (current) {
        await tx
          .update(profiles)
          .set({
            id: authUser.id,
            email,
            role: "stall",
            stallId: stall.id,
            mustChangePassword: true,
            lastAccessAt: null,
            updatedAt: now,
          })
          .where(eq(profiles.id, current.id));
      } else {
        await tx.insert(profiles).values({
          id: authUser.id,
          email,
          role: "stall",
          stallId: stall.id,
          mustChangePassword: true,
        });
      }
    }

    if (!stall.enabled) {
      if (!transferSource || authUser.banned_until) {
        const { error } = await supabaseAdmin().auth.admin.updateUserById(authUser.id, {
          ban_duration: "none",
        });

        if (error) {
          throw new AccessError("Não foi possível reativar o acesso no Supabase.");
        }
      }

      await tx
        .update(stalls)
        .set({ enabled: true, updatedAt: new Date() })
        .where(eq(stalls.id, stall.id));
    }

    // Gera o link só depois de persistir o perfil dentro da transação e sob os
    // locks acima. O token fica em memória para o e-mail pós-commit e nunca é
    // devolvido ao navegador do admin. Se a geração falhar, o perfil é mantido
    // pendente para uma nova tentativa de reenvio.
    const link = await generateAccessLink({ user: authUser, email });

    return {
      kind: "access_link",
      stallId: stall.id,
      stallName: stall.name,
      email,
      link,
    };
  });
}

/**
 * Kind legado `temp_password_sent` mantido para o histórico e para o
 * `lastSentAt` da lista. Só é gravado depois de o Gmail aceitar o destinatário;
 * nenhum link ou token é registrado.
 */
async function recordAccessLinkSent(input: {
  stallId: string;
  email: string;
  actorId?: string;
}): Promise<void> {
  try {
    await db().insert(accessEvents).values({
      stallId: input.stallId,
      actorId: input.actorId ?? null,
      email: input.email,
      kind: "temp_password_sent",
    });
  } catch (error) {
    // O e-mail já foi aceito pelo Gmail; uma falha de auditoria não pode
    // invalidar o link que a pessoa acabou de receber.
    console.error(
      "[blipo] falha ao registrar envio do link de acesso",
      error instanceof Error ? error.name : "erro desconhecido",
    );
  }
}

/**
 * Dispara o e-mail só depois que o Supabase Auth e o perfil já foram
 * confirmados pelo commit da transação. O link nunca é devolvido à UI: uma
 * falha de SMTP mantém o perfil pendente e permite reenviar.
 */
async function deliverAccessLink(
  grant: IssuedAccessLinkGrant,
  actorId?: string,
): Promise<AccessGrant> {
  const publicGrant = {
    kind: "access_link" as const,
    stallId: grant.stallId,
    stallName: grant.stallName,
    email: grant.email,
  };

  // Falha na geração: não há e-mail para enviar. O perfil já ficou pendente
  // no commit, então o admin pode usar "Reenviar link" sem expor o caso.
  if (!grant.link) {
    return {
      ...publicGrant,
      delivery: {
        status: "failed",
        message:
          "Não foi possível gerar o link de acesso agora. O acesso ficou pendente; use “Reenviar link” para tentar novamente.",
      },
    };
  }

  const delivery = await sendAccessEmail({
    to: grant.email,
    stallName: grant.stallName,
    link: grant.link,
  }).catch((error: unknown) => {
    console.error(
      "[blipo] falha inesperada ao enviar o link de acesso",
      error instanceof Error ? error.name : "erro desconhecido",
    );

    return {
      ok: false as const,
      code: "EUNKNOWN",
      message: "O envio pelo Gmail falhou. Tente novamente.",
    };
  });

  if (!delivery.ok) {
    return {
      ...publicGrant,
      delivery: { status: "failed", message: delivery.message },
    };
  }

  await recordAccessLinkSent({
    stallId: grant.stallId,
    email: grant.email,
    actorId,
  });

  return { ...publicGrant, delivery: { status: "sent" } };
}

export async function grantAccess(input: {
  stallId: string;
  email: string;
  actorId?: string;
}): Promise<AccessGrant> {
  const email = input.email.trim().toLowerCase();

  if (!EMAIL_RE.test(email)) {
    throw new AccessError("Informe um e-mail válido.");
  }

  const grant = await issueAccess({
    stallId: input.stallId,
    requestedEmail: email,
  });

  return grant.kind === "access_link"
    ? deliverAccessLink(grant, input.actorId)
    : grant;
}

export async function reissueAccess(input: {
  stallId: string;
  actorId?: string;
}): Promise<AccessGrant> {
  const grant = await issueAccess({ stallId: input.stallId });

  return grant.kind === "access_link"
    ? deliverAccessLink(grant, input.actorId)
    : grant;
}

export async function setStallEnabled(input: {
  actorId: string;
  stallId: string;
  enabled: boolean;
}): Promise<void> {
  await db().transaction(async (tx) => {
    // Travamos a barraca e o perfil juntos para que uma transferência
    // concorrente não possa realocar o perfil entre o ban e o commit.
    const [stall] = await tx
      .select()
      .from(stalls)
      .where(eq(stalls.id, input.stallId))
      .limit(1)
      .for("update");

    if (!stall) {
      throw new AccessError("Barraca não encontrada.");
    }

    const [profile] = await tx
      .select({ id: profiles.id })
      .from(profiles)
      .where(eq(profiles.stallId, stall.id))
      .limit(1)
      .for("update");

    const now = new Date();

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

    if (profile) {
      try {
        const { error } = await supabaseAdmin().auth.admin.updateUserById(profile.id, {
          ban_duration: input.enabled ? "none" : "876000h",
        });

        if (error) {
          throw error;
        }
      } catch (error) {
        console.error("[blipo] falha ao atualizar ban do usuário", error);

        if (input.enabled) {
          throw new AccessError("Não foi possível reativar o acesso no Supabase.");
        }
      }
    }
  });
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
