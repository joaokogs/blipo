import "server-only";

import { and, asc, desc, eq } from "drizzle-orm";

import { db } from "@/db/client";
import { menuItems, orderItems, orders, stalls } from "@/db/schema";

import { isUuidV4 } from "./ids";
import {
  PAY_AT_PICKUP,
  type StoreMenuItem,
  type StoreOrder,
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
      name: order.stallName,
      category: order.stallCategory,
    },
    items,
  };
}
