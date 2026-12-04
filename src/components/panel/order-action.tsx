"use client";

import { useFormStatus } from "react-dom";

import { markOrderPickedUp, markOrderReady } from "@/app/actions/orders";
import type { OrderStatus } from "@/lib/order-utils";

function SubmitButton({
  idle,
  pending,
  tone,
}: {
  idle: string;
  pending: string;
  tone: "solid" | "outline";
}) {
  const status = useFormStatus();

  return (
    <button
      type="submit"
      disabled={status.pending}
      className={
        tone === "solid"
          ? "inline-flex min-w-[78px] items-center justify-center rounded-full bg-ink px-3 py-1.5 text-[10px] text-paper transition-opacity hover:opacity-85 disabled:opacity-50"
          : "inline-flex min-w-[78px] items-center justify-center border border-ink px-3 py-1.5 text-[10px] text-ink transition-colors hover:bg-surface-2 disabled:opacity-50"
      }
    >
      {status.pending ? pending : idle}
    </button>
  );
}

export function OrderAction({
  orderId,
  status,
}: {
  orderId: string;
  status: OrderStatus;
}) {
  if (status === "ready") {
    return (
      <form action={markOrderPickedUp}>
        <input type="hidden" name="orderId" value={orderId} />
        <SubmitButton idle="Entregar" pending="Entregando…" tone="outline" />
      </form>
    );
  }

  if (status === "received" || status === "preparing") {
    return (
      <form action={markOrderReady}>
        <input type="hidden" name="orderId" value={orderId} />
        <SubmitButton idle="Pronto" pending="Salvando…" tone="solid" />
      </form>
    );
  }

  return <span className="text-[10px] text-ink-3">—</span>;
}
