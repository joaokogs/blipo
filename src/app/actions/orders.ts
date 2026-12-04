"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { requireStallUser } from "@/lib/auth";
import { setOrderStatus } from "@/lib/orders";

async function currentStallId(): Promise<string> {
  const user = await requireStallUser();

  if (!user.stallId) {
    redirect("/login");
  }

  return user.stallId;
}

export async function markOrderReady(formData: FormData): Promise<void> {
  const stallId = await currentStallId();
  const orderId = String(formData.get("orderId") ?? "");

  if (!orderId) {
    return;
  }

  try {
    await setOrderStatus({ stallId, orderId, next: "ready" });
  } catch (error) {
    console.error("[blipo] falha ao marcar pedido como pronto", error);
  }

  revalidatePath("/painel");
  revalidatePath("/painel/pedidos");
}

export async function markOrderPickedUp(formData: FormData): Promise<void> {
  const stallId = await currentStallId();
  const orderId = String(formData.get("orderId") ?? "");

  if (!orderId) {
    return;
  }

  try {
    await setOrderStatus({ stallId, orderId, next: "picked_up" });
  } catch (error) {
    console.error("[blipo] falha ao marcar pedido como retirado", error);
  }

  revalidatePath("/painel");
  revalidatePath("/painel/pedidos");
}
