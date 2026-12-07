import Link from "next/link";
import { redirect } from "next/navigation";

import { OrdersBoard } from "@/components/panel/orders-board";
import { PanelShell } from "@/components/panel/shell";
import { requireStallUser } from "@/lib/auth";
import {
  ACTIVE_ORDER_STATUSES,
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
            Acompanhe a fila e mova os pedidos entre as colunas. Confirme a
            retirada depois de conferir o código e o pagamento no balcão.
          </p>

          <Link
            href="/painel/cozinha"
            className="mt-3 inline-flex items-center gap-2 border border-line px-3 py-2 text-[11px] text-ink-2 transition-colors hover:border-ink hover:text-ink"
          >
            Cozinha
            <svg
              width="12"
              height="12"
              viewBox="0 0 16 16"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.4"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M3 8h10M9 4l4 4-4 4" />
            </svg>
          </Link>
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
              href={
                filter.id === "todos"
                  ? "/painel/pedidos"
                  : `/painel/pedidos?status=${filter.id}`
              }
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

      <OrdersBoard orders={filtered} />
    </PanelShell>
  );
}
