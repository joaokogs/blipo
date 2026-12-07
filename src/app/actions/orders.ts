"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import type { OrderMoveState } from "@/lib/action-types";
import { requireStallUser } from "@/lib/auth";
import { canMoveOrder, type OrderStatus } from "@/lib/order-utils";
import {
  moveOrderStatus,
  OrderStatusError,
  setOrderStatus,
  type OrderTargetStatus,
} from "@/lib/orders";

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const KANBAN_ORIGINS: OrderStatus[] = ["received", "preparing", "ready"];
const KANBAN_TARGETS: OrderTargetStatus[] = [
  "preparing",
  "ready",
  "picked_up",
];

async function currentStallId(): Promise<string> {
  const user = await requireStallUser();

  if (!user.stallId) {
    redirect("/login");
  }

  return user.stallId;
}

function revalidatePanel() {
  revalidatePath("/painel");
  revalidatePath("/painel/pedidos");
  revalidatePath("/painel/cozinha");
}

export async function markOrderReady(formData: FormData): Promise<void> {
  const stallId = await currentStallId();
  const orderId = String(formData.get("orderId") ?? "");

  if (!orderId) {
    return;
  }

  try {
    await setOrderStatus({ stallId, orderId, next: "ready" });
    revalidatePath(`/comprar/pedido/${orderId}`);
  } catch (error) {
    console.error("[blipo] falha ao marcar pedido como pronto", error);
  }

  revalidatePanel();
}

export async function markOrderPickedUp(formData: FormData): Promise<void> {
  const stallId = await currentStallId();
  const orderId = String(formData.get("orderId") ?? "");

  if (!orderId) {
    return;
  }

  try {
    await setOrderStatus({ stallId, orderId, next: "picked_up" });
    revalidatePath(`/comprar/pedido/${orderId}`);
  } catch (error) {
    console.error("[blipo] falha ao marcar pedido como retirado", error);
  }

  revalidatePanel();
}

export async function moveOrderAction(input?: {
  orderId?: unknown;
  from?: unknown;
  to?: unknown;
}): Promise<OrderMoveState> {
  const stallId = await currentStallId();
  const orderId =
    typeof input?.orderId === "string" ? input.orderId.trim() : "";
  const from = input?.from as OrderStatus;
  const to = input?.to as OrderTargetStatus;

  if (!UUID_PATTERN.test(orderId)) {
    return { error: "Pedido inválido. Atualize a página e tente novamente." };
  }

  if (
    !KANBAN_ORIGINS.includes(from) ||
    !KANBAN_TARGETS.includes(to) ||
    !canMoveOrder(from, to)
  ) {
    return { error: "Movimento inválido para este pedido." };
  }

  try {
    await moveOrderStatus({ stallId, orderId, from, to });
  } catch (error) {
    if (error instanceof OrderStatusError) {
      return { error: error.message };
    }

    console.error("[blipo] falha ao mover pedido no quadro", error);

    return { error: "Não foi possível mover o pedido. Tente novamente." };
  }

  revalidatePath(`/comprar/pedido/${orderId}`);
  revalidatePanel();

  return {};
}
