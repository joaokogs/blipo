import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { OrderStatusRefresher } from "@/components/order-status-refresher";
import { formatDateTime } from "@/lib/format";
import {
  ORDER_STATUS_LABELS,
  formatBRL,
  type OrderStatus,
} from "@/lib/order-utils";
import { getStoreOrder } from "@/lib/storefront";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Acompanhar pedido",
  robots: {
    index: false,
    follow: false,
    nocache: true,
  },
  referrer: "no-referrer",
};

const STATUS_CONTENT: Record<
  OrderStatus,
  { headline: string; description: string }
> = {
  received: {
    headline: "Pedido recebido.",
    description:
      "A barraca já recebeu sua comanda. Acompanhe por aqui até a hora de retirar.",
  },
  preparing: {
    headline: "Seu pedido está em preparo.",
    description:
      "A cozinha da barraca está trabalhando na sua comanda. Não é preciso fazer nada agora.",
  },
  ready: {
    headline: "Pronto para retirada.",
    description:
      "Vá até o balcão da barraca e informe o código de retirada para receber o pedido.",
  },
  picked_up: {
    headline: "Pedido retirado.",
    description: "Bom apetite. Este link continua disponível como registro do pedido.",
  },
  cancelled: {
    headline: "Pedido cancelado.",
    description: "Fale com a barraca no balcão para entender o que aconteceu.",
  },
};

const PROGRESS_STEPS: { status: OrderStatus; label: string }[] = [
  { status: "received", label: "Recebido" },
  { status: "preparing", label: "Preparo" },
  { status: "ready", label: "Pronto" },
  { status: "picked_up", label: "Retirado" },
];

function OrderProgress({ status }: { status: OrderStatus }) {
  const currentIndex = PROGRESS_STEPS.findIndex((step) => step.status === status);

  return (
    <ol className="mt-8 grid grid-cols-4 gap-1.5 sm:gap-2">
      {PROGRESS_STEPS.map((step, index) => {
        const complete = currentIndex >= 0 && index <= currentIndex;
        const current = index === currentIndex;

        return (
          <li key={step.status}>
            <div
              className={
                complete ? "h-[3px] bg-paper" : "h-[3px] bg-paper/20"
              }
            />
            <p
              className={
                current
                  ? "mt-3 font-mono text-[9px] tracking-[0.1em] text-paper uppercase"
                  : complete
                    ? "mt-3 font-mono text-[9px] tracking-[0.1em] text-paper/65 uppercase"
                    : "mt-3 font-mono text-[9px] tracking-[0.1em] text-paper/35 uppercase"
              }
            >
              {step.label}
            </p>
          </li>
        );
      })}
    </ol>
  );
}

export default async function PublicOrderPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const order = await getStoreOrder(id);

  if (!order) {
    notFound();
  }

  const content = STATUS_CONTENT[order.status];
  const isActive =
    order.status === "received" ||
    order.status === "preparing" ||
    order.status === "ready";
  const paymentCopy = order.status === "picked_up"
      ? `Valor do pedido: ${formatBRL(order.totalCents)}. Pagamento diretamente na barraca; o app não processa pagamento.`
      : order.status === "cancelled"
        ? "Este pedido foi cancelado. O app não processa pagamento."
        : `Pague ${formatBRL(order.totalCents)} diretamente na barraca ao retirar. O app não processa pagamento.`;
  const itemCount = order.items.reduce(
    (total, item) => total + item.quantity,
    0,
  );

  return (
    <main className="mx-auto w-full max-w-5xl px-4 pb-16 sm:px-8">
      <OrderStatusRefresher active={isActive} />

      <div className="pt-6">
        <Link
          href="/comprar"
          className="text-[11px] text-ink-2 underline-offset-4 hover:text-ink hover:underline"
        >
          ← Ver barraquinhas
        </Link>
      </div>

      <section className="mt-6 bg-ink px-5 py-8 text-paper sm:px-10 sm:py-10">
        <p className="font-mono text-[10px] tracking-[0.14em] text-paper/50 uppercase">
          Pedido {order.code}
        </p>
        <h1 className="mt-3 max-w-2xl font-display text-[36px] leading-[1.04] font-semibold tracking-tight sm:text-[44px]">
          {content.headline}
        </h1>
        <p className="mt-3 max-w-2xl text-[12px] leading-6 text-paper/65">
          {content.description}
        </p>

        {order.status === "cancelled" ? (
          <p className="mt-8 border border-paper/25 px-4 py-3 text-[11px] leading-5 text-paper/70">
            Este pedido não está mais na fila da barraca.
          </p>
        ) : (
          <OrderProgress status={order.status} />
        )}

        <div className="mt-8 bg-paper p-5 text-ink sm:p-6">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <p className="mono-label">Código de retirada</p>
              <p className="mt-1 font-display text-[34px] leading-none font-semibold tracking-tight sm:text-[52px]">
                {order.pickupCode}
              </p>
            </div>
            <div className="sm:text-right">
              <p className="mono-label">Status</p>
              <p className="mt-1 text-[12px] font-medium">
                {ORDER_STATUS_LABELS[order.status]}
              </p>
            </div>
          </div>

          <div className="mt-6 border-t border-line pt-4">
            <p className="mono-label">Retire no balcão</p>
            <p className="mt-1 font-display text-[24px] font-semibold tracking-tight">
              {order.stall.name}
            </p>
            {order.stall.category ? (
              <p className="mt-1 text-[11px] text-ink-2">{order.stall.category}</p>
            ) : null}
            <p className="mt-2 text-[11px] leading-5 text-ink-2">
              Informe o código de retirada para a barraca.
            </p>
          </div>
        </div>
      </section>

      <div className="mt-4 grid grid-cols-1 items-start gap-4 sm:grid-cols-[minmax(0,1fr)_300px]">
        <section className="border border-line bg-paper p-5 sm:p-6">
          <div className="flex items-baseline justify-between gap-3 border-b border-line pb-4">
            <h2 className="font-display text-[20px] font-semibold">Seu pedido</h2>
            <span className="mono-label">
              {itemCount} {itemCount === 1 ? "item" : "itens"}
            </span>
          </div>

          <ul>
            {order.items.map((item, index) => (
              <li
                key={`${item.name}-${index}`}
                className="flex items-start justify-between gap-4 border-b border-line py-4 last:border-b-0"
              >
                <div>
                  <p className="text-[13px] font-medium">{item.name}</p>
                  <p className="mt-1 font-mono text-[10px] text-ink-2">
                    {item.quantity} × {formatBRL(item.unitPriceCents)}
                  </p>
                </div>
                <span className="font-mono text-[11px] whitespace-nowrap">
                  {formatBRL(item.quantity * item.unitPriceCents)}
                </span>
              </li>
            ))}
          </ul>

          <div className="flex items-baseline justify-between border-t border-line pt-4">
            <span className="mono-label">Total</span>
            <span className="font-display text-[28px] font-semibold">
              {formatBRL(order.totalCents)}
            </span>
          </div>
        </section>

        <aside className="flex flex-col gap-4">
          <section className="border border-line bg-paper p-5">
            <p className="mono-label">Pagamento</p>
            <p className="mt-2 text-[13px] font-medium">
              No balcão, na retirada
            </p>
            <p className="mt-2 text-[10px] leading-4 text-ink-2">
              {paymentCopy}
            </p>
          </section>

          <section className="border border-line bg-paper p-5">
            <p className="mono-label">Detalhes</p>
            <dl className="mt-3 flex flex-col gap-3">
              <div>
                <dt className="text-[10px] text-ink-3">Cliente</dt>
                <dd className="mt-0.5 text-[12px]">
                  {order.customerName ?? "Não informado"}
                </dd>
              </div>
              <div>
                <dt className="text-[10px] text-ink-3">Feito em</dt>
                <dd className="mt-0.5 text-[12px]">
                  {formatDateTime(order.createdAt)}
                </dd>
              </div>
            </dl>
          </section>

          <p className="border border-line bg-surface-2 px-4 py-3 text-[10px] leading-4 text-ink-2">
            Guarde este link para acompanhar o pedido. Ele é pessoal e não
            aparece em buscas.
          </p>
        </aside>
      </div>

      {isActive ? (
        <p className="mt-4 text-center text-[10px] text-ink-3">
          Esta página atualiza sozinha a cada 25 segundos.
        </p>
      ) : null}
    </main>
  );
}
