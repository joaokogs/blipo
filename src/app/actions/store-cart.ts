"use server";

import { getStoreStalls } from "@/lib/storefront";

/**
 * Resolve os nomes e itens atuais das barracas com sacola salva neste
 * navegador. A função de dados valida os UUIDs e limita a quantidade de
 * barracas consultadas.
 */
export async function loadBagStalls(stallIds: string[]) {
  if (!Array.isArray(stallIds)) {
    return [];
  }

  return getStoreStalls(stallIds);
}
