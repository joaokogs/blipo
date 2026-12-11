"use client";

import Link from "next/link";

import { forgetLastOrderId, readLastOrderId } from "@/lib/last-order";
import { rememberOrderInHistory } from "@/lib/order-history";

export function OrderExitLink({
  stallId,
  orderId,
}: {
  stallId: string;
  orderId: string;
}) {
  function leaveOrder() {
    // Ao desativar a retomada, o pedido confirmado continua no histórico.
    // Migramos apenas a referência salva localmente para esta barraca, nunca
    // um ID que veio de um link compartilhado.
    const rememberedOrderId = readLastOrderId(stallId);

    if (rememberedOrderId?.toLowerCase() === orderId) {
      rememberOrderInHistory(orderId);
    }

    forgetLastOrderId(stallId, orderId);
  }

  return (
    <Link
      href="/comprar"
      onNavigate={leaveOrder}
      className="text-[11px] text-ink-2 underline-offset-4 hover:text-ink hover:underline"
    >
      ← Ver barraquinhas
    </Link>
  );
}
