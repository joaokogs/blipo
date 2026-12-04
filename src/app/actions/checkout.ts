"use server";

import { revalidatePath } from "next/cache";
import type { CheckoutActionState } from "@/lib/action-types";
import { CheckoutError, createStoreOrder, type CheckoutLine } from "@/lib/checkout";
import { isUuidV4 } from "@/lib/ids";
import {
  MAX_CART_ITEM_QUANTITY,
  MAX_CART_LINES,
  MAX_CART_QUANTITY,
} from "@/lib/storefront-types";

const MAX_DB_INT = 2_147_483_647;
const MAX_CUSTOMER_NAME = 60;
const MAX_ITEMS_PAYLOAD = 8_000;

function invalidInput(message: string): CheckoutActionState {
  return { error: message };
}

function parseItems(value: string): CheckoutLine[] | CheckoutActionState {
  if (value.length > MAX_ITEMS_PAYLOAD) {
    return invalidInput("A sacola enviada é muito grande. Reduza a quantidade de itens.");
  }

  let parsed: unknown;

  try {
    parsed = JSON.parse(value);
  } catch {
    return invalidInput("Não foi possível ler a sacola. Atualize a página e tente novamente.");
  }

  if (!Array.isArray(parsed) || parsed.length === 0 || parsed.length > MAX_CART_LINES) {
    return invalidInput("A sacola precisa ter entre 1 e 30 itens.");
  }

  const lines: CheckoutLine[] = [];
  const seen = new Set<string>();
  let totalQuantity = 0;

  for (const entry of parsed) {
    if (typeof entry !== "object" || entry === null || Array.isArray(entry)) {
      return invalidInput("Dados da sacola inválidos.");
    }

    const record = entry as Record<string, unknown>;

    if (Object.keys(record).sort().join("|") !== "id|quantity|unitPriceCents") {
      return invalidInput("Dados da sacola inválidos.");
    }

    const menuItemId = typeof record.id === "string" ? record.id.toLowerCase() : "";
    const quantity = record.quantity;
    const unitPriceCents = record.unitPriceCents;

    if (!isUuidV4(menuItemId)) {
      return invalidInput("Um item da sacola é inválido.");
    }

    if (
      typeof quantity !== "number" ||
      !Number.isInteger(quantity) ||
      quantity < 1 ||
      quantity > MAX_CART_ITEM_QUANTITY
    ) {
      return invalidInput("A quantidade de um item está fora do limite.");
    }

    if (
      typeof unitPriceCents !== "number" ||
      !Number.isInteger(unitPriceCents) ||
      unitPriceCents < 0 ||
      unitPriceCents > MAX_DB_INT
    ) {
      return invalidInput("O preço de um item é inválido.");
    }

    if (seen.has(menuItemId)) {
      return invalidInput("A sacola tem itens duplicados.");
    }

    seen.add(menuItemId);
    totalQuantity += quantity;

    if (totalQuantity > MAX_CART_QUANTITY) {
      return invalidInput("A sacola passou do limite de 50 unidades.");
    }

    lines.push({ menuItemId, quantity, unitPriceCents });
  }

  return lines;
}

export async function submitStoreOrder(
  _previousState: CheckoutActionState,
  formData: FormData,
): Promise<CheckoutActionState> {
  const stallId = String(formData.get("stallId") ?? "").trim().toLowerCase();
  const orderId = String(formData.get("orderId") ?? "").trim().toLowerCase();
  const customerName = String(formData.get("customerName") ?? "")
    .replace(/\s+/g, " ")
    .trim();
  const itemsValue = String(formData.get("items") ?? "");

  if (!isUuidV4(stallId)) {
    return invalidInput("Barraca inválida. Atualize a página e tente novamente.");
  }

  if (!isUuidV4(orderId)) {
    return invalidInput("Não foi possível identificar o pedido. Atualize a página e tente novamente.");
  }

  if (customerName.length > MAX_CUSTOMER_NAME) {
    return invalidInput("O nome deve ter no máximo 60 caracteres.");
  }

  const lines = parseItems(itemsValue);

  if (!Array.isArray(lines)) {
    return lines;
  }

  let createdOrderId: string;

  try {
    const result = await createStoreOrder({
      orderId,
      stallId,
      customerName: customerName || null,
      lines,
    });

    createdOrderId = result.orderId;
  } catch (error) {
    if (error instanceof CheckoutError) {
      return {
        error: error.message,
        priceChanges: error.details.priceChanges,
        unavailableItems: error.details.unavailableItems,
      };
    }

    console.error("[blipo] falha ao criar pedido público", error);

    return invalidInput("Não foi possível registrar o pedido. Tente novamente.");
  }

  revalidatePath("/painel");
  revalidatePath("/painel/pedidos");
  return { orderId: createdOrderId };
}
