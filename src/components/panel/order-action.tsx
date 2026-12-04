"use client";

import { useRef, useState, type FormEvent } from "react";
import { useFormStatus } from "react-dom";

import { markOrderPickedUp, markOrderReady } from "@/app/actions/orders";
import {
  OrderConfirmDialog,
  type OrderConfirmationTarget,
} from "@/components/order-confirm-dialog";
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
  code,
  pickupCode,
  customerName,
  totalCents,
  paymentMethod,
}: {
  orderId: string;
  status: OrderStatus;
  code: string;
  pickupCode: string;
  customerName: string | null;
  totalCents: number;
  paymentMethod: string;
}) {
  const formRef = useRef<HTMLFormElement>(null);
  const confirmed = useRef(false);
  const [confirming, setConfirming] = useState(false);

  if (status !== "ready" && status !== "received" && status !== "preparing") {
    return <span className="text-[10px] text-ink-3">—</span>;
  }

  const target: OrderConfirmationTarget =
    status === "ready" ? "picked_up" : "ready";

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    if (confirmed.current) {
      confirmed.current = false;
      return;
    }

    event.preventDefault();
    setConfirming(true);
  }

  function confirm() {
    const form = formRef.current;

    if (!form) {
      return;
    }

    setConfirming(false);
    confirmed.current = true;
    form.requestSubmit();
  }

  return (
    <>
      <form
        ref={formRef}
        action={target === "picked_up" ? markOrderPickedUp : markOrderReady}
        onSubmit={handleSubmit}
      >
        <input type="hidden" name="orderId" value={orderId} />
        <SubmitButton
          idle={target === "picked_up" ? "Entregar" : "Pronto"}
          pending={target === "picked_up" ? "Entregando…" : "Salvando…"}
          tone={target === "picked_up" ? "outline" : "solid"}
        />
      </form>

      <OrderConfirmDialog
        open={confirming}
        target={target}
        order={{ code, pickupCode, customerName, totalCents, paymentMethod }}
        onConfirm={confirm}
        onCancel={() => setConfirming(false)}
      />
    </>
  );
}
