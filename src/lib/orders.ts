import "server-only";

import { and, asc, desc, eq, gte, inArray, ne } from "drizzle-orm";

import { db } from "@/db/client";
import { orderItems, orders } from "@/db/schema";

import { formatTime } from "./format";
import {
  ACTIVE_ORDER_STATUSES,
  canMoveOrder,
  formatElapsed,
  type OrderStatus,
} from "./order-utils";
import { PAY_AT_PICKUP } from "./storefront-types";

export type OrderView = {
  id: string;
  code: string;
  pickupCode: string;
  customerName: string | null;
  status: OrderStatus;
  totalCents: number;
  paymentMethod: string;
  createdAt: string;
  createdLabel: string;
  readyAt: string | null;
  elapsed: string;
  itemsLabel: string;
  itemCount: number;
};

type ItemRow = {
  orderId: string;
  name: string;
  quantity: number;
  unitPriceCents: number;
  notes: string | null;
};

function startOfToday(): Date {
  const date = new Date();
  date.setHours(0, 0, 0, 0);
  return date;
}

function buildItemMap(items: ItemRow[]): Map<string, ItemRow[]> {
  const map = new Map<string, ItemRow[]>();

  for (const item of items) {
    const list = map.get(item.orderId) ?? [];
    list.push(item);
    map.set(item.orderId, list);
  }

  return map;
}

function toView(
  order: {
    id: string;
    code: string;
    pickupCode: string;
    customerName: string | null;
    status: OrderStatus;
    totalCents: number;
    paymentMethod: string;
    createdAt: Date;
    readyAt: Date | null;
  },
  items: ItemRow[] | undefined,
): OrderView {
  const list = items ?? [];

  return {
    id: order.id,
    code: order.code,
    pickupCode: order.pickupCode,
    customerName: order.customerName,
    status: order.status,
    totalCents: order.totalCents,
    paymentMethod: order.paymentMethod,
    createdAt: order.createdAt.toISOString(),
    createdLabel: formatTime(order.createdAt),
    readyAt: order.readyAt?.toISOString() ?? null,
    elapsed: formatElapsed(order.createdAt),
    itemsLabel: list.map((item) => `${item.name} ×${item.quantity}`).join(", "),
    itemCount: list.reduce((total, item) => total + item.quantity, 0),
  };
}

async function itemsForOrders(orderIds: string[]): Promise<ItemRow[]> {
  if (orderIds.length === 0) {
    return [];
  }

  return db()
    .select({
      orderId: orderItems.orderId,
      name: orderItems.name,
      quantity: orderItems.quantity,
      unitPriceCents: orderItems.unitPriceCents,
      notes: orderItems.notes,
    })
    .from(orderItems)
    .where(inArray(orderItems.orderId, orderIds));
}

export async function getPanelData(stallId: string) {
  const today = startOfToday();

  const [todayOrders, activeOrders] = await Promise.all([
    db()
      .select()
      .from(orders)
      .where(and(eq(orders.stallId, stallId), gte(orders.createdAt, today)))
      .orderBy(desc(orders.createdAt)),
    db()
      .select()
      .from(orders)
      .where(
        and(
          eq(orders.stallId, stallId),
          inArray(orders.status, ACTIVE_ORDER_STATUSES),
        ),
      )
      .orderBy(asc(orders.createdAt)),
  ]);

  const ids = [...new Set([...todayOrders, ...activeOrders].map((order) => order.id))];
  const items = await itemsForOrders(ids);
  const itemMap = buildItemMap(items);

  const validOrders = todayOrders.filter((order) => order.status !== "cancelled");
  const sales = validOrders.filter(
    (order) => order.paymentMethod !== PAY_AT_PICKUP || order.status === "picked_up",
  );
  const revenueCents = sales.reduce((total, order) => total + order.totalCents, 0);
  const avgTicketCents = sales.length
    ? Math.round(revenueCents / sales.length)
    : 0;

  const prepTimes = validOrders
    .filter((order) => order.readyAt)
    .map(
      (order) =>
        (order.readyAt!.getTime() - order.createdAt.getTime()) / 60000,
    )
    .filter((minutes) => minutes >= 0);

  const avgPrepMinutes = prepTimes.length
    ? Math.round(prepTimes.reduce((total, value) => total + value, 0) / prepTimes.length)
    : null;

  const saleIds = new Set(sales.map((order) => order.id));
  const hourly = Array.from({ length: 7 }, (_, index) => {
    const hour = index === 6 ? 0 : 18 + index;
    const hourOrders = sales.filter(
      (order) => order.createdAt.getHours() === hour,
    );

    return {
      label: `${String(hour).padStart(2, "0")}h`,
      valueCents: hourOrders.reduce((total, order) => total + order.totalCents, 0),
      count: hourOrders.length,
      highlight: false,
    };
  });

  const peak = Math.max(...hourly.map((entry) => entry.valueCents));

  for (const entry of hourly) {
    entry.highlight = entry.valueCents > 0 && entry.valueCents === peak;
  }

  const topMap = new Map<string, { quantity: number; revenueCents: number }>();

  for (const item of items) {
    if (!saleIds.has(item.orderId)) {
      continue;
    }

    const current = topMap.get(item.name) ?? { quantity: 0, revenueCents: 0 };
    current.quantity += item.quantity;
    current.revenueCents += item.quantity * item.unitPriceCents;
    topMap.set(item.name, current);
  }

  const topItems = [...topMap.entries()]
    .map(([name, value]) => ({ name, ...value }))
    .sort((a, b) => b.quantity - a.quantity)
    .slice(0, 4);

  return {
    kpis: {
      ordersToday: validOrders.length,
      revenueCents,
      avgTicketCents,
      avgPrepMinutes,
    },
    queue: activeOrders.map((order) => toView(order, itemMap.get(order.id))),
    hourly,
    topItems,
    revenueCents,
  };
}

export async function listOrders(stallId: string): Promise<OrderView[]> {
  const rows = await db()
    .select()
    .from(orders)
    .where(eq(orders.stallId, stallId))
    .orderBy(desc(orders.createdAt))
    .limit(120);

  const items = await itemsForOrders(rows.map((row) => row.id));
  const itemMap = buildItemMap(items);

  return rows.map((row) => toView(row, itemMap.get(row.id)));
}

export type KitchenOrderStatus = Extract<
  OrderStatus,
  "received" | "preparing"
>;

export type KitchenOrderItem = {
  name: string;
  quantity: number;
  notes: string | null;
};

export type KitchenOrder = {
  id: string;
  code: string;
  pickupCode: string;
  customerName: string | null;
  status: KitchenOrderStatus;
  totalCents: number;
  paymentMethod: string;
  createdAt: string;
  elapsed: string;
  items: KitchenOrderItem[];
};

const KITCHEN_ORDER_STATUSES: KitchenOrderStatus[] = [
  "received",
  "preparing",
];

export async function listKitchenOrders(
  stallId: string,
): Promise<KitchenOrder[]> {
  const rows = await db()
    .select()
    .from(orders)
    .where(
      and(
        eq(orders.stallId, stallId),
        inArray(orders.status, KITCHEN_ORDER_STATUSES),
      ),
    )
    .orderBy(asc(orders.createdAt));

  const items = await itemsForOrders(rows.map((row) => row.id));
  const itemMap = buildItemMap(items);

  return rows.map((row) => {
    const list = itemMap.get(row.id) ?? [];
    const status: KitchenOrderStatus =
      row.status === "preparing" ? "preparing" : "received";

    return {
      id: row.id,
      code: row.code,
      pickupCode: row.pickupCode,
      customerName: row.customerName,
      status,
      totalCents: row.totalCents,
      paymentMethod: row.paymentMethod,
      createdAt: row.createdAt.toISOString(),
      elapsed: formatElapsed(row.createdAt),
      items: list.map((item) => ({
        name: item.name,
        quantity: item.quantity,
        notes: item.notes?.trim() || null,
      })),
    };
  });
}

export type OrderTargetStatus = "preparing" | "ready" | "picked_up";

export class OrderStatusError extends Error {}

async function transitionOrderStatus(input: {
  stallId: string;
  orderId: string;
  from: OrderStatus[];
  next: OrderTargetStatus;
}): Promise<void> {
  if (
    input.from.length === 0 ||
    !input.from.every((status) => canMoveOrder(status, input.next))
  ) {
    throw new OrderStatusError("Movimento inválido para este pedido.");
  }

  const now = new Date();
  const change =
    input.next === "ready"
      ? { status: "ready" as const, readyAt: now }
      : input.next === "picked_up"
        ? { status: "picked_up" as const, pickedUpAt: now }
        : { status: "preparing" as const };

  const updated = await db()
    .update(orders)
    .set(change)
    .where(
      and(
        eq(orders.id, input.orderId),
        eq(orders.stallId, input.stallId),
        inArray(orders.status, input.from),
      ),
    )
    .returning({ id: orders.id });

  if (updated.length > 0) {
    return;
  }

  const [current] = await db()
    .select({ status: orders.status })
    .from(orders)
    .where(
      and(eq(orders.id, input.orderId), eq(orders.stallId, input.stallId)),
    )
    .limit(1);

  if (!current) {
    throw new OrderStatusError("Pedido não encontrado.");
  }

  throw new OrderStatusError(
    "Este pedido já mudou de coluna. A fila foi atualizada.",
  );
}

export async function moveOrderStatus(input: {
  stallId: string;
  orderId: string;
  from: OrderStatus;
  to: OrderTargetStatus;
}): Promise<void> {
  await transitionOrderStatus({
    stallId: input.stallId,
    orderId: input.orderId,
    from: [input.from],
    next: input.to,
  });
}

export async function setOrderStatus(input: {
  stallId: string;
  orderId: string;
  next: "ready" | "picked_up";
}): Promise<void> {
  await transitionOrderStatus({
    stallId: input.stallId,
    orderId: input.orderId,
    from:
      input.next === "ready" ? ["received", "preparing"] : ["ready"],
    next: input.next,
  });
}

export async function getOrderCounts(stallId: string) {
  const rows = await db()
    .select({ status: orders.status })
    .from(orders)
    .where(and(eq(orders.stallId, stallId), ne(orders.status, "cancelled")));

  const counts = {
    received: 0,
    preparing: 0,
    ready: 0,
    picked_up: 0,
    cancelled: 0,
  };

  for (const row of rows) {
    counts[row.status] += 1;
  }

  return counts;
}
