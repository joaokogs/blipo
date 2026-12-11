import "server-only";

import { and, asc, desc, eq, inArray } from "drizzle-orm";

import { db } from "@/db/client";
import { menuItems, orderItems, orders, stalls } from "@/db/schema";

import { isUuidV4 } from "./ids";
import {
  MAX_BAG_STALLS,
  MAX_ORDER_HISTORY_LOOKUPS,
  PAY_AT_PICKUP,
  type StoreMenuItem,
  type StoreOrder,
  type StoreOrderSummary,
  type StoreStall,
  type StoreStallSummary,
} from "./storefront-types";

type SearchableStall = StoreStallSummary & {
  searchText: string;
};

function normalize(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

function emptyResult() {
  return { stalls: [] as StoreStallSummary[], categories: [] as string[] };
}

export async function listStorefront(input: {
  query?: string;
  category?: string;
}): Promise<{ stalls: StoreStallSummary[]; categories: string[] }> {
  const rows = await db()
    .select({
      stallId: stalls.id,
      stallName: stalls.name,
      stallCategory: stalls.category,
      itemName: menuItems.name,
      itemPriceCents: menuItems.priceCents,
    })
    .from(stalls)
    .leftJoin(
      menuItems,
      and(eq(menuItems.stallId, stalls.id), eq(menuItems.available, true)),
    )
    .where(eq(stalls.enabled, true))
    .orderBy(asc(stalls.name), desc(menuItems.featured), asc(menuItems.position), asc(menuItems.name));

  if (rows.length === 0) {
    return emptyResult();
  }

  const stallMap = new Map<string, SearchableStall>();
  const itemNames = new Map<string, string[]>();

  for (const row of rows) {
    let stall = stallMap.get(row.stallId);

    if (!stall) {
      stall = {
        id: row.stallId,
        name: row.stallName,
        category: row.stallCategory,
        availableItemCount: 0,
        featuredItem: null,
        searchText: "",
      };
      stallMap.set(row.stallId, stall);
      itemNames.set(row.stallId, []);
    }

    if (row.itemName === null || row.itemPriceCents === null) {
      continue;
    }

    stall.availableItemCount += 1;
    itemNames.get(row.stallId)!.push(row.itemName);

    if (!stall.featuredItem) {
      stall.featuredItem = {
        name: row.itemName,
        priceCents: row.itemPriceCents,
      };
    }
  }

  for (const stall of stallMap.values()) {
    stall.searchText = normalize(
      [stall.name, stall.category ?? "", ...(itemNames.get(stall.id) ?? [])].join(" "),
    );
  }

  const categories = [
    ...new Set(
      [...stallMap.values()]
        .map((stall) => stall.category)
        .filter((category): category is string => Boolean(category)),
    ),
  ].sort((a, b) => a.localeCompare(b, "pt-BR"));

  const normalizedQuery = input.query ? normalize(input.query.trim()) : "";
  const selectedCategory = input.category?.trim() ?? "";

  const filtered = [...stallMap.values()]
    .filter((stall) => {
      if (selectedCategory && stall.category !== selectedCategory) {
        return false;
      }

      return !normalizedQuery || stall.searchText.includes(normalizedQuery);
    })
    .map((stall) => ({
      id: stall.id,
      name: stall.name,
      category: stall.category,
      availableItemCount: stall.availableItemCount,
      featuredItem: stall.featuredItem,
    }));

  return { stalls: filtered, categories };
}

export async function getStoreStall(stallId: string): Promise<StoreStall | null> {
  if (!isUuidV4(stallId)) {
    return null;
  }

  const [stall] = await db()
    .select({
      id: stalls.id,
      name: stalls.name,
      category: stalls.category,
    })
    .from(stalls)
    .where(and(eq(stalls.id, stallId), eq(stalls.enabled, true)))
    .limit(1);

  if (!stall) {
    return null;
  }

  const items: StoreMenuItem[] = await db()
    .select({
      id: menuItems.id,
      name: menuItems.name,
      description: menuItems.description,
      category: menuItems.category,
      priceCents: menuItems.priceCents,
      available: menuItems.available,
      featured: menuItems.featured,
    })
    .from(menuItems)
    .where(eq(menuItems.stallId, stall.id))
    .orderBy(asc(menuItems.position), asc(menuItems.name));

  return { ...stall, items };
}

/**
 * Carrega em lote as barracas de sacolas salvas no navegador. Inclui itens
 * indisponíveis para que a página do carrinho consiga mostrar o que foi
 * removido do cardápio, em vez de descartar a sacola silenciosamente.
 */
export async function getStoreStalls(stallIds: string[]): Promise<StoreStall[]> {
  const ids = [
    ...new Set(
      stallIds
        .filter((stallId): stallId is string => typeof stallId === "string" && isUuidV4(stallId))
        .map((stallId) => stallId.toLowerCase()),
    ),
  ].slice(0, MAX_BAG_STALLS);

  if (ids.length === 0) {
    return [];
  }

  const stallRows = await db()
    .select({
      id: stalls.id,
      name: stalls.name,
      category: stalls.category,
    })
    .from(stalls)
    .where(and(inArray(stalls.id, ids), eq(stalls.enabled, true)))
    .orderBy(asc(stalls.name));

  if (stallRows.length === 0) {
    return [];
  }

  const itemRows = await db()
    .select({
      stallId: menuItems.stallId,
      id: menuItems.id,
      name: menuItems.name,
      description: menuItems.description,
      category: menuItems.category,
      priceCents: menuItems.priceCents,
      available: menuItems.available,
      featured: menuItems.featured,
    })
    .from(menuItems)
    .where(inArray(menuItems.stallId, stallRows.map((stall) => stall.id)))
    .orderBy(asc(menuItems.position), asc(menuItems.name));

  const itemsByStall = new Map<string, StoreMenuItem[]>();

  for (const item of itemRows) {
    const items = itemsByStall.get(item.stallId) ?? [];
    items.push({
      id: item.id,
      name: item.name,
      description: item.description,
      category: item.category,
      priceCents: item.priceCents,
      available: item.available,
      featured: item.featured,
    });
    itemsByStall.set(item.stallId, items);
  }

  return stallRows.map((stall) => ({
    ...stall,
    items: itemsByStall.get(stall.id) ?? [],
  }));
}

export async function getStoreOrder(orderId: string): Promise<StoreOrder | null> {
  if (!isUuidV4(orderId)) {
    return null;
  }

  const [order] = await db()
    .select({
      id: orders.id,
      code: orders.code,
      pickupCode: orders.pickupCode,
      customerName: orders.customerName,
      status: orders.status,
      totalCents: orders.totalCents,
      createdAt: orders.createdAt,
      stallId: stalls.id,
      stallName: stalls.name,
      stallCategory: stalls.category,
    })
    .from(orders)
    .innerJoin(stalls, eq(orders.stallId, stalls.id))
    .where(and(eq(orders.id, orderId), eq(orders.paymentMethod, PAY_AT_PICKUP)))
    .limit(1);

  if (!order) {
    return null;
  }

  const items = await db()
    .select({
      name: orderItems.name,
      quantity: orderItems.quantity,
      unitPriceCents: orderItems.unitPriceCents,
    })
    .from(orderItems)
    .where(eq(orderItems.orderId, order.id));

  return {
    code: order.code,
    pickupCode: order.pickupCode,
    customerName: order.customerName,
    status: order.status,
    totalCents: order.totalCents,
    createdAt: order.createdAt.toISOString(),
    stall: {
      id: order.stallId,
      name: order.stallName,
      category: order.stallCategory,
    },
    items,
  };
}

/**
 * Consulta em lote a projeção mínima dos pedidos salvos no histórico local.
 * Aplica o mesmo filtro de pagamento público e limita a quantidade de IDs para
 * que a Server Action não vire uma consulta arbitrária e ilimitada.
 */
export async function getStoreOrderSummaries(
  orderIds: string[],
): Promise<StoreOrderSummary[]> {
  const ids = [
    ...new Set(
      orderIds
        .filter((orderId): orderId is string => typeof orderId === "string" && isUuidV4(orderId))
        .map((orderId) => orderId.toLowerCase()),
    ),
  ].slice(0, MAX_ORDER_HISTORY_LOOKUPS);

  if (ids.length === 0) {
    return [];
  }

  const rows = await db()
    .select({
      id: orders.id,
      code: orders.code,
      status: orders.status,
      createdAt: orders.createdAt,
      stallId: stalls.id,
      stallName: stalls.name,
    })
    .from(orders)
    .innerJoin(stalls, eq(orders.stallId, stalls.id))
    .where(
      and(
        inArray(orders.id, ids),
        eq(orders.paymentMethod, PAY_AT_PICKUP),
      ),
    )
    .orderBy(desc(orders.createdAt));

  return rows.map((order) => ({
    id: order.id,
    code: order.code,
    status: order.status,
    createdAt: order.createdAt.toISOString(),
    stall: {
      id: order.stallId,
      name: order.stallName,
    },
  }));
}

/**
 * Confirma apenas a identidade de um pedido público da barraca, sem expor
 * itens ou status. Usado para validar a referência local antes de retomar.
 */
export async function isPublicOrderOfStall(
  orderId: string,
  stallId: string,
): Promise<boolean> {
  if (!isUuidV4(orderId) || !isUuidV4(stallId)) {
    return false;
  }

  const [order] = await db()
    .select({ id: orders.id })
    .from(orders)
    .where(
      and(
        eq(orders.id, orderId),
        eq(orders.stallId, stallId),
        eq(orders.paymentMethod, PAY_AT_PICKUP),
      ),
    )
    .limit(1);

  return Boolean(order);
}
