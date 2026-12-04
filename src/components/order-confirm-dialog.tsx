"use client";

import { ConfirmDialog } from "@/components/confirm-dialog";
import { formatBRL } from "@/lib/order-utils";
import { PAY_AT_PICKUP } from "@/lib/storefront-types";

export type OrderConfirmationTarget = "ready" | "picked_up";

export type ConfirmableOrder = {
  code: string;
  pickupCode: string;
  customerName: string | null;
  totalCents: number;
  paymentMethod: string;
};

export function OrderConfirmDialog({
  open,
  target,
  order,
  pending = false,
  onConfirm,
  onCancel,
}: {
  open: boolean;
  target: OrderConfirmationTarget;
  order: ConfirmableOrder | null;
  pending?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const ready = target === "ready";
  const code = order?.code ?? "";
  const pickupCode = order?.pickupCode ?? code;

  return (
    <ConfirmDialog
      open={open && order !== null}
      title={ready ? "Marcar pedido como pronto?" : "Confirmar entrega?"}
      description={
        ready
          ? `O pedido ${code} vai para a coluna Prontos e fica disponível para retirada no acompanhamento do cliente.`
          : `Confirme que o pedido ${code} foi retirado pelo cliente. Esta ação encerra o pedido.`
      }
      confirmLabel={ready ? "Marcar como pronto" : "Confirmar entrega"}
      pendingLabel={ready ? "Marcando…" : "Confirmando…"}
      pending={pending}
      onConfirm={onConfirm}
      onCancel={onCancel}
    >
      {order ? (
        <div className="grid gap-2">
          <dl className="grid gap-1 border border-line bg-surface px-3 py-2 text-[11px]">
            <div className="flex items-baseline justify-between gap-3">
              <dt className="text-ink-3">Pedido</dt>
              <dd className="font-mono font-medium">
                {order.code}
                {pickupCode !== order.code ? ` · retirada ${pickupCode}` : null}
              </dd>
            </div>
            <div className="flex items-baseline justify-between gap-3">
              <dt className="text-ink-3">Cliente</dt>
              <dd>{order.customerName ?? "Cliente"}</dd>
            </div>
            <div className="flex items-baseline justify-between gap-3">
              <dt className="text-ink-3">Total</dt>
              <dd className="tabular-nums">{formatBRL(order.totalCents)}</dd>
            </div>
          </dl>

          {!ready && order.paymentMethod === PAY_AT_PICKUP ? (
            <p className="border border-line bg-surface-2 px-3 py-2 text-[10px] leading-4">
              Pagamento no balcão: confira o pagamento e o código{" "}
              <strong className="font-mono">{order.pickupCode}</strong> antes de
              confirmar. Esta ação não cobra nem registra um novo pagamento.
            </p>
          ) : null}
        </div>
      ) : null}
    </ConfirmDialog>
  );
}
