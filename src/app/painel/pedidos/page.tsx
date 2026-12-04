import Link from "next/link";
import { redirect } from "next/navigation";

import { OrderAction } from "@/components/panel/order-action";
import { PanelShell } from "@/components/panel/shell";
import { requireStallUser } from "@/lib/auth";
import { formatTime } from "@/lib/format";
import {
  ACTIVE_ORDER_STATUSES,
  formatBRL,
  ORDER_STATUS_LABELS,
  type OrderStatus,
} from "@/lib/order-utils";
import { listOrders, type OrderView } from "@/lib/orders";

export const metadata = {
  title: "Pedidos",
};

export const dynamic = "force-dynamic";

const filters = [
  { id: "todos", label: "Todos" },
  { id: "ativos", label: "Ativos" },
  { id: "recebidos", label: "Recebidos" },
  { id: "preparando", label: "Em preparo" },
  { id: "prontos", label: "Prontos" },
  { id: "retirados", label: "Retirados" },
] as const;

const statusByFilter: Record<string, OrderStatus> = {
  recebidos: "received",
  preparando: "preparing",
  prontos: "ready",
  retirados: "picked_up",
};

function matches(order: OrderView, filter: string): boolean {
  if (filter === "ativos") {
    return ACTIVE_ORDER_STATUSES.includes(order.status);
  }

  const status = statusByFilter[filter];

  return status ? order.status === status : true;
}

function StatusPill({ status }: { status: OrderStatus }) {
  const className =
    status === "ready"
      ? "bg-ink text-paper"
      : status === "picked_up"
        ? "border border-line text-ink-3"
        : status === "cancelled"
          ? "border border-line text-ink-3 line-through"
          : "border border-ink text-ink";

  return (
    <span
      className={`inline-flex whitespace-nowrap px-2 py-1 font-mono text-[9px] tracking-[0.08em] uppercase ${className}`}
    >
      {ORDER_STATUS_LABELS[status]}
    </span>
  );
}

function paymentLabel(method: string): string {
  if (method === "pay_at_pickup") return "Balcão";
  if (method === "pix") return "PIX";
  if (method === "card") return "Cartão";

  return method;
}

export default async function OrdersPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>;
}) {
  const user = await requireStallUser();

  if (!user.stallId) {
    redirect("/login");
  }

  const { status = "todos" } = await searchParams;
  const orders = await listOrders(user.stallId);
  const active = orders.filter((order) =>
    ACTIVE_ORDER_STATUSES.includes(order.status),
  );
  const filtered = orders.filter((order) => matches(order, status));

  return (
    <PanelShell
      stallName={user.stallName ?? "Minha barraca"}
      category={user.stallCategory}
      email={user.email}
      active="pedidos"
      pendingOrders={active.length}
    >
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="mono-label">Operação do festival</p>
          <h1 className="mt-2 font-display text-4xl font-semibold tracking-tight">
            Pedidos
          </h1>
          <p className="mt-2 max-w-xl text-[12px] leading-5 text-ink-2">
            Acompanhe a fila, marque pedidos como prontos e confirme a retirada
            no balcão.
          </p>
        </div>

        <div className="flex gap-6 border-t border-line pt-3 sm:border-t-0 sm:pt-0">
          {[
            [active.length, "ativos"],
            [orders.filter((order) => order.status === "ready").length, "prontos"],
            [orders.length, "no histórico"],
          ].map(([value, label]) => (
            <div key={label}>
              <p className="font-display text-2xl font-semibold">{value}</p>
              <p className="mono-label mt-0.5">{label}</p>
            </div>
          ))}
        </div>
      </div>

      <nav className="mt-6 flex flex-wrap gap-1">
        {filters.map((filter) => {
          const isActive = status === filter.id;

          return (
            <Link
              key={filter.id}
              href={filter.id === "todos" ? "/painel/pedidos" : `/painel/pedidos?status=${filter.id}`}
              className={
                isActive
                  ? "border border-ink bg-ink px-3 py-1.5 text-[11px] text-paper"
                  : "border border-line px-3 py-1.5 text-[11px] text-ink-2 hover:border-ink hover:text-ink"
              }
            >
              {filter.label}
            </Link>
          );
        })}
      </nav>

      <div className="mt-4 overflow-x-auto border border-line">
        <table className="w-full min-w-[980px] border-collapse text-left">
          <thead className="bg-surface-2">
            <tr>
              {[
                "Pedido",
                "Cliente",
                "Itens",
                "Total",
                "Pagamento",
                "Status",
                "Horário",
                "Ação",
              ].map((label) => (
                <th
                  key={label}
                  className="mono-label px-4 py-3 font-normal whitespace-nowrap"
                >
                  {label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {filtered.length === 0 ? (
              <tr>
                <td
                  colSpan={8}
                  className="px-4 py-10 text-center text-[11px] text-ink-3"
                >
                  Nenhum pedido neste filtro.
                </td>
              </tr>
            ) : null}

            {filtered.map((order) => (
              <tr
                key={order.id}
                className="border-t border-line align-middle hover:bg-surface"
              >
                <td className="px-4 py-3 whitespace-nowrap">
                  <span className="font-mono text-[12px] font-medium">
                    {order.code}
                  </span>
                  {order.pickupCode !== order.code ? (
                    <span className="font-mono text-[12px] text-ink-3">
                      {" "}· {order.pickupCode}
                    </span>
                  ) : null}
                </td>
                <td className="px-4 py-3 text-[11px] whitespace-nowrap">
                  {order.customerName ?? "Cliente"}
                </td>
                <td className="max-w-[280px] px-4 py-3 text-[10px] leading-4 text-ink-2">
                  {order.itemsLabel || "—"}
                </td>
                <td className="px-4 py-3 text-[11px] whitespace-nowrap">
                  {formatBRL(order.totalCents)}
                </td>
                <td className="px-4 py-3 text-[10px] whitespace-nowrap text-ink-2">
                  {paymentLabel(order.paymentMethod)}
                </td>
                <td className="px-4 py-3">
                  <StatusPill status={order.status} />
                </td>
                <td className="px-4 py-3 font-mono text-[10px] whitespace-nowrap text-ink-2">
                  {formatTime(order.createdAt)}
                </td>
                <td className="px-4 py-3">
                  <div className="flex justify-end">
                    <OrderAction orderId={order.id} status={order.status} />
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </PanelShell>
  );
}
