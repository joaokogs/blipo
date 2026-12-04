"use client";

import Link from "next/link";

import type { OrderView } from "@/lib/orders";
import { formatBRL, ORDER_STATUS_LABELS } from "@/lib/order-utils";

import { OrderAction } from "./order-action";

export function LiveQueue({ orders }: { orders: OrderView[] }) {
  return (
    <section className="flex flex-col border border-line bg-paper">
      <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-4">
        <div className="flex items-baseline gap-3">
          <h2 className="font-display text-[17px] font-semibold">Fila ao vivo</h2>
          <span className="mono-label">{orders.length} ativos</span>
        </div>
        <Link
          href="/painel/pedidos"
          className="text-[11px] text-ink-2 underline-offset-4 hover:text-ink hover:underline"
        >
          Ver todos →
        </Link>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full min-w-[680px] border-collapse text-left">
          <thead>
            <tr>
              {["Código", "Itens", "Valor", "Espera", "Ação"].map((label) => (
                <th
                  key={label}
                  className="mono-label px-5 py-3 font-normal whitespace-nowrap"
                >
                  {label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {orders.length === 0 ? (
              <tr>
                <td
                  colSpan={5}
                  className="px-5 py-10 text-center text-[11px] text-ink-3"
                >
                  Nenhum pedido ativo agora.
                </td>
              </tr>
            ) : null}

            {orders.map((order) => (
              <tr
                key={order.id}
                className={`border-t border-line ${
                  order.status === "ready" ? "bg-surface" : ""
                }`}
              >
                <td className="px-5 py-3 whitespace-nowrap">
                  <span className="font-mono text-[12px] font-medium">
                    {order.code}
                  </span>
                  <span className="font-mono text-[12px] text-ink-3">
                    {" "}
                    · {order.pickupCode}
                  </span>
                  <p className="mt-0.5 text-[9px] text-ink-3">
                    {ORDER_STATUS_LABELS[order.status]}
                  </p>
                </td>
                <td className="max-w-[260px] px-5 py-3 text-[10px] leading-4 text-ink-2">
                  {order.itemsLabel || "—"}
                  <p className="text-[9px] text-ink-3">
                    {order.customerName ?? "Cliente"}
                  </p>
                </td>
                <td className="px-5 py-3 text-[10px] whitespace-nowrap">
                  {formatBRL(order.totalCents)}
                </td>
                <td className="px-5 py-3 font-mono text-[10px] whitespace-nowrap text-ink-2">
                  {order.elapsed}
                </td>
                <td className="px-5 py-3 text-right">
                  <OrderAction orderId={order.id} status={order.status} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <p className="mt-auto border-t border-line px-5 py-3 text-[10px] leading-4 text-ink-3">
        Toque em Pronto quando o pedido estiver no balcão. O cliente recebe um
        aviso automático.
      </p>
    </section>
  );
}
