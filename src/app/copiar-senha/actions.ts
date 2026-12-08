"use server";

import type { TempPasswordLinkResult } from "@/lib/action-types";
import { readTempPasswordLinkToken } from "@/lib/temp-password-link";

/**
 * Resolve o fragmento do e-mail de senha temporária. É chamada por POST
 * (Server Action) a partir da página /copiar-senha, depois que o cliente lê o
 * hash da URL. O token não passa por GET, cache ou HTML; a senha só existe na
 * resposta desta chamada.
 */
export async function revealTempPassword(
  token: string,
): Promise<TempPasswordLinkResult> {
  return readTempPasswordLinkToken(token);
}
