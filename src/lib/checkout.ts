import "server-only";

import { randomInt } from "node:crypto";

import { and, count, eq, gte, inArray, sql } from "drizzle-orm";

import { db } from "@/db/client";
import { menuItems, orderItems, orders, stalls } from "@/db/schema";

import type { CheckoutPriceChange } from "./action-types";
import { PAY_AT_PICKUP } from "./storefront-types";

export type CheckoutLine = {
  menuItemId: string;
  quantity: number;
  unitPriceCents: number;
};

type CheckoutErrorDetails = {
  priceChanges?: CheckoutPriceChange[];
  unavailableItems?: string[];
};

export class CheckoutError extends Error {
  readonly details: CheckoutErrorDetails;

  constructor(message: string, details: CheckoutErrorDetails = {}) {
    super(message);
    this.name = "CheckoutError";
    this.details = details;
  }
}

const CODE_ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";

function randomCode(size: number): string {
  let value = "";

  for (let index = 0; index < size; index += 1) {
    value += CODE_ALPHABET[randomInt(0, CODE_ALPHABET.length)];
  }

  return value;
}

function generateOrderCode(): string {
  return `${randomCode(4)}-${randomCode(4)}`;
}

function sameStallError(): CheckoutError {
  return new CheckoutError(
    "Não foi possível registrar o pedido. Atualize a página e tente novamente.",
  );
}

export async function createStoreOrder(input: {
  orderId: string;
  stallId: string;
  customerName: string | null;
  lines: CheckoutLine[];
}): Promise<{ orderId: string }> {
  return db().transaction(async (tx) => {
    // Serialize checkout per stall so concurrent requests share the same queue limit.
    await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${input.stallId}, 0))`);

    async function isRecordedOrder() {
      const [existing] = await tx
        .select({ stallId: orders.stallId, paymentMethod: orders.paymentMethod })
        .from(orders)
        .where(eq(orders.id, input.orderId))
        .limit(1);

      if (!existing) {
        return false;
      }
      if (existing.stallId !== input.stallId || existing.paymentMethod !== PAY_AT_PICKUP) {
        throw sameStallError();
      }
      return true;
    }

    if (await isRecordedOrder()) {
      return { orderId: input.orderId };
    }

    const [stall] = await tx
      .select({ id: stalls.id })
      .from(stalls)
      .where(and(eq(stalls.id, input.stallId), eq(stalls.enabled, true)))
      .limit(1)
      .for("share");

    if (!stall) {
      throw new CheckoutError(
        "Esta barraca não está recebendo pedidos agora. Escolha outra barraca.",
      );
    }

    const [recent] = await tx
      .select({ total: count() })
      .from(orders)
      .where(and(
        eq(orders.stallId, stall.id),
        eq(orders.paymentMethod, PAY_AT_PICKUP),
        gte(orders.createdAt, sql`now() - interval '1 minute'`),
      ));

    if (recent.total >= 60) {
      throw new CheckoutError("A barraca está recebendo muitos pedidos. Tente novamente em um minuto.");
    }

    const itemIds = input.lines.map((line) => line.menuItemId);
    const catalog = await tx
      .select({
        id: menuItems.id,
        name: menuItems.name,
        priceCents: menuItems.priceCents,
        available: menuItems.available,
      })
      .from(menuItems)
      .where(
        and(eq(menuItems.stallId, input.stallId), inArray(menuItems.id, itemIds)),
      )
      .for("share");

    const catalogById = new Map(catalog.map((item) => [item.id, item]));

    if (catalog.length !== itemIds.length) {
      throw new CheckoutError(
        "Um item da sacola não pertence mais a esta barraca. Atualize o cardápio e revise a sacola.",
        { unavailableItems: [] },
      );
    }

    const unavailableItems = input.lines
      .map((line) => catalogById.get(line.menuItemId)!)
      .filter((item) => !item.available)
      .map((item) => item.name);

    if (unavailableItems.length > 0) {
      throw new CheckoutError(
        "Alguns itens ficaram indisponíveis. Atualize o cardápio e revise a sacola.",
        { unavailableItems },
      );
    }

    const priceChanges: CheckoutPriceChange[] = input.lines
      .map((line) => {
        const item = catalogById.get(line.menuItemId)!;

        return item.priceCents === line.unitPriceCents
          ? null
          : {
              id: item.id,
              name: item.name,
              unitPriceCents: item.priceCents,
            };
      })
      .filter((change): change is CheckoutPriceChange => change !== null);

    if (priceChanges.length > 0) {
      throw new CheckoutError(
        "Os preços do cardápio mudaram. Atualize o cardápio e confirme os novos valores.",
        { priceChanges },
      );
    }

    const totalCents = input.lines.reduce((total, line) => {
      return total + line.quantity * catalogById.get(line.menuItemId)!.priceCents;
    }, 0);

    if (totalCents > 2_147_483_647) {
      throw new CheckoutError("O total do pedido é muito alto. Reduza a quantidade de itens.");
    }

    for (let attempt = 0; attempt < 3; attempt += 1) {
      const code = generateOrderCode();
      const [created] = await tx
        .insert(orders)
        .values({
          id: input.orderId,
          stallId: input.stallId,
          code,
          pickupCode: code,
          customerName: input.customerName,
          status: "received",
          totalCents,
          paymentMethod: PAY_AT_PICKUP,
        })
        .onConflictDoNothing()
        .returning({ id: orders.id });

      if (created) {
        await tx.insert(orderItems).values(
          input.lines.map((line) => {
            const item = catalogById.get(line.menuItemId)!;

            return {
              orderId: created.id,
              menuItemId: item.id,
              name: item.name,
              quantity: line.quantity,
              unitPriceCents: item.priceCents,
            };
          }),
        );
        return { orderId: created.id };
      }

      if (await isRecordedOrder()) {
        return { orderId: input.orderId };
      }
    }

    throw sameStallError();
  });
}
