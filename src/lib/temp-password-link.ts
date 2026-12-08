import { createCipheriv, createDecipheriv, hkdfSync, randomBytes } from "node:crypto";

import type { TempPasswordLinkResult } from "./action-types";
import { supabaseSecretKey } from "./env";

/**
 * Atalho de cópia de senha temporária.
 *
 * Mantido apenas para abrir links já enviados antes da migração para o convite
 * nativo do Supabase Auth (/copiar-senha). O e-mail de liberação atual não cria
 * mais atalhos de cópia.
 *
 * O token vai no fragmento da URL (#...), então nunca chega ao servidor por
 * GET, logs de acesso ou prefetch. Ele carrega apenas a senha e o prazo,
 * cifrados com AES-256-GCM (IV aleatório por token). A chave é derivada com
 * HKDF do segredo server-only já existente (Supabase secret key), com salt e
 * info próprios; o propósito do token entra como AAD para separar domínios.
 *
 * O prazo vale só para o atalho: a senha continua válida até a troca.
 * Uso exclusivo no servidor (Server Action legacy).
 */
const ALGORITHM = "aes-256-gcm";
const KEY_BYTES = 32;
const IV_BYTES = 12;
const TAG_BYTES = 16;
const VERSION = 1;
const MAX_TOKEN_LENGTH = 512;
const MAX_PASSWORD_LENGTH = 128;
const TOKEN_RE = /^[A-Za-z0-9_-]+$/;

const KEY_SALT = "blipo.temp-password-link.salt.v1";
const KEY_INFO = "blipo.temp-password-link.key.v1";
const TOKEN_AAD = Buffer.from("blipo.temp-password-link.aad.v1", "utf8");

export const TEMP_PASSWORD_LINK_TTL_MS = 24 * 60 * 60 * 1000;

type TokenPayload = {
  v: number;
  exp: number;
  p: string;
};

function deriveKey(): Buffer {
  const secret = supabaseSecretKey();

  if (!secret) {
    throw new Error("Segredo do servidor ausente para o atalho de senha.");
  }

  return Buffer.from(
    hkdfSync("sha256", secret, KEY_SALT, KEY_INFO, KEY_BYTES),
  );
}

function isValidPayload(value: unknown): value is TokenPayload {
  if (!value || typeof value !== "object") {
    return false;
  }

  const payload = value as Partial<TokenPayload>;

  return (
    payload.v === VERSION &&
    typeof payload.exp === "number" &&
    Number.isFinite(payload.exp) &&
    typeof payload.p === "string" &&
    payload.p.length > 0 &&
    payload.p.length <= MAX_PASSWORD_LENGTH
  );
}

export function createTempPasswordLinkToken(
  password: string,
  now = Date.now(),
): string {
  if (
    typeof password !== "string" ||
    password.length === 0 ||
    password.length > MAX_PASSWORD_LENGTH
  ) {
    throw new Error("Senha inválida para o atalho de cópia.");
  }

  const iv = randomBytes(IV_BYTES);
  const cipher = createCipheriv(ALGORITHM, deriveKey(), iv);
  cipher.setAAD(TOKEN_AAD);

  const payload: TokenPayload = {
    v: VERSION,
    exp: now + TEMP_PASSWORD_LINK_TTL_MS,
    p: password,
  };

  const ciphertext = Buffer.concat([
    cipher.update(JSON.stringify(payload), "utf8"),
    cipher.final(),
  ]);

  return Buffer.concat([iv, cipher.getAuthTag(), ciphertext]).toString(
    "base64url",
  );
}

export function readTempPasswordLinkToken(
  token: string,
  now = Date.now(),
): TempPasswordLinkResult {
  if (
    typeof token !== "string" ||
    token.length < IV_BYTES + TAG_BYTES + 1 ||
    token.length > MAX_TOKEN_LENGTH ||
    !TOKEN_RE.test(token)
  ) {
    return { status: "invalid" };
  }

  const data = Buffer.from(token, "base64url");

  if (data.length <= IV_BYTES + TAG_BYTES) {
    return { status: "invalid" };
  }

  try {
    const iv = data.subarray(0, IV_BYTES);
    const tag = data.subarray(IV_BYTES, IV_BYTES + TAG_BYTES);
    const ciphertext = data.subarray(IV_BYTES + TAG_BYTES);
    const decipher = createDecipheriv(ALGORITHM, deriveKey(), iv);
    decipher.setAAD(TOKEN_AAD);
    decipher.setAuthTag(tag);

    const plaintext = Buffer.concat([
      decipher.update(ciphertext),
      decipher.final(),
    ]).toString("utf8");
    const payload: unknown = JSON.parse(plaintext);

    if (!isValidPayload(payload)) {
      return { status: "invalid" };
    }

    if (payload.exp <= now) {
      return { status: "expired" };
    }

    return { status: "ready", password: payload.p };
  } catch {
    // Token adulterado, de outra chave ou fora do formato: nada é logado para
    // não guardar a senha nem o próprio token.
    return { status: "invalid" };
  }
}
