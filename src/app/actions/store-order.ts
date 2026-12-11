"use server";

import {
  getStoreOrderSummaries,
  isPublicOrderOfStall,
} from "@/lib/storefront";

/**
 * Valida a referência local do último pedido. Retorna `false` somente quando o
 * servidor confirmou que o pedido não existe ou não pertence à barraca.
 */
export async function verifyStoredOrder(
  orderId: string,
  stallId: string,
): Promise<boolean> {
  if (typeof orderId !== "string" || typeof stallId !== "string") {
    return false;
  }

  return isPublicOrderOfStall(orderId, stallId);
}

/**
 * Carrega os códigos e status atuais dos pedidos do histórico local. A função
 * de dados valida os UUIDs e limita a quantidade de entradas consultadas.
 */
export async function loadStoredOrderSummaries(orderIds: string[]) {
  if (!Array.isArray(orderIds)) {
    return [];
  }

  return getStoreOrderSummaries(orderIds);
}
