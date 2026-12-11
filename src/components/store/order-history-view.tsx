"use client";

import Link from "next/link";
import { useEffect, useState, useSyncExternalStore } from "react";

import { loadStoredOrderSummaries } from "@/app/actions/store-order";
import { formatDateTime } from "@/lib/format";
import {
  getOrderHistoryServerSnapshot,
  getOrderHistorySnapshot,
  subscribeOrderHistory,
} from "@/lib/order-history";
import { ORDER_STATUS_LABELS } from "@/lib/order-utils";
import { MAX_ORDER_HISTORY_LOOKUPS, type StoreOrderSummary } from "@/lib/storefront-types";

import { StoreLoadingNotice } from "./store-loading";

type OrdersLookup =
  | { status: "loading" }
  | { status: "error" }
  | { status: "ready"; orders: StoreOrderSummary[]; missing: number };

function OrderHistoryResults({ orderIds }: { orderIds: string[] }) {
  const [lookup, setLookup] = useState<OrdersLookup>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;

    async function loadOrders() {
      const orders: StoreOrderSummary[] = [];
      try {
        for (let index = 0; index < orderIds.length; index += MAX_ORDER_HISTORY_LOOKUPS) {
          const batch = await loadStoredOrderSummaries(
            orderIds.slice(index, index + MAX_ORDER_HISTORY_LOOKUPS),
          );
          if (!active) {
            return;
          }
          orders.push(...batch);
        }

        orders.sort((left, right) => right.createdAt.localeCompare(left.createdAt));
        setLookup({
          status: "ready",
          orders,
          missing: orderIds.length - orders.length,
        });
      } catch {
        if (active) {
          setLookup({ status: "error" });
        }
      }
    }

    void loadOrders();

    return () => {
      active = false;
    };
  }, [orderIds, attempt]);

  function retry() {
    setLookup({ status: "loading" });
    setAttempt((current) => current + 1);
  }

  if (lookup.status === "loading") {
    return <StoreLoadingNotice label="Carregando seus pedidos..." />;
  }

  if (lookup.status === "error") {
    return (
      <div className="max-w-2xl border border-line bg-surface-2 px-6 py-10">
        <p className="font-display text-[22px] font-semibold">
          Não foi possível consultar seus pedidos agora.
        </p>
        <p className="mt-3 text-[12px] leading-6 text-ink-2">
          Seus pedidos continuam salvos neste navegador. Tente novamente em
          instantes.
        </p>
        <button type="button" onClick={retry} className="btn-ghost mt-6">
          Tentar novamente
        </button>
      </div>
    );
  }

  if (lookup.orders.length === 0) {
    return (
      <div className="max-w-2xl border border-line bg-surface-2 px-6 py-10">
        <p className="font-display text-[22px] font-semibold">
          Os pedidos salvos não estão mais disponíveis.
        </p>
        <p className="mt-3 text-[12px] leading-6 text-ink-2">
          A barraca pode ter removido o pedido. Fale com ela no balcão se
          precisar de ajuda.
        </p>
        <Link href="/comprar" className="btn-ghost mt-6">
          Ver barraquinhas
        </Link>
      </div>
    );
  }

  return (
    <div className="flex max-w-3xl flex-col gap-3">
      {lookup.orders.map((order) => (
        <article key={order.id} className="border border-line bg-paper">
          <div className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <p className="mono-label">{formatDateTime(order.createdAt)}</p>
              <h2 className="mt-1.5 font-display text-[23px] leading-tight font-semibold tracking-tight">
                {order.stall.name}
              </h2>
              <p className="mt-1 font-mono text-[10px] text-ink-2">
                Pedido {order.code}
              </p>
            </div>

            <div className="flex shrink-0 items-center justify-between gap-4 sm:justify-end">
              <span className="border border-line px-2 py-1 font-mono text-[9px] tracking-[0.08em] text-ink-2 uppercase">
                {ORDER_STATUS_LABELS[order.status]}
              </span>
              <Link
                href={`/comprar/pedido/${order.id}`}
                className="btn-ghost whitespace-nowrap"
              >
                Acompanhar →
              </Link>
            </div>
          </div>
        </article>
      ))}

      {lookup.missing > 0 ? (
        <p className="border border-line bg-surface-2 px-4 py-3 text-[10px] leading-4 text-ink-2">
          {lookup.missing}{" "}
          {lookup.missing === 1
            ? "pedido salvo não está mais disponível"
            : "pedidos salvos não estão mais disponíveis"}
          .
        </p>
      ) : null}
    </div>
  );
}

export function StoreOrderHistoryView() {
  const history = useSyncExternalStore(
    subscribeOrderHistory,
    getOrderHistorySnapshot,
    getOrderHistoryServerSnapshot,
  );

  function renderContent() {
    if (history.status === "loading") {
      return <StoreLoadingNotice label="Carregando seus pedidos..." />;
    }

    if (history.status === "unavailable") {
      return (
        <div className="max-w-2xl border border-line bg-surface-2 px-6 py-10">
          <p className="font-display text-[22px] font-semibold">
            Não foi possível ler o histórico deste navegador.
          </p>
          <p className="mt-3 text-[12px] leading-6 text-ink-2">
            O armazenamento local pode estar bloqueado. Libere o armazenamento
            para este site e recarregue a página.
          </p>
          <Link href="/comprar" className="btn-ghost mt-6">
            Ver barraquinhas
          </Link>
        </div>
      );
    }

    if (history.orderIds.length === 0) {
      return (
        <div className="max-w-2xl border border-line bg-surface-2 px-6 py-10">
          <p className="font-display text-[22px] font-semibold">
            Nenhum pedido salvo neste navegador.
          </p>
          <p className="mt-3 text-[12px] leading-6 text-ink-2">
            Os pedidos confirmados neste navegador aparecem aqui para você
            acompanhar o preparo e a retirada.
          </p>
          <Link href="/comprar" className="btn-primary mt-6">
            Ver barraquinhas
          </Link>
        </div>
      );
    }

    return (
      <OrderHistoryResults
        key={history.orderIds.join("|")}
        orderIds={history.orderIds}
      />
    );
  }

  return (
    <main className="mx-auto w-full max-w-6xl px-4 pb-16 sm:px-8">
      <div className="pt-6">
        <Link
          href="/comprar"
          className="text-[11px] text-ink-2 underline-offset-4 hover:text-ink hover:underline"
        >
          ← Todas as barraquinhas
        </Link>
      </div>

      <header className="mt-6 border-b border-line pb-7">
        <p className="mono-label">Seus pedidos</p>
        <h1 className="mt-4 max-w-3xl font-display text-[36px] leading-[1.02] font-semibold tracking-tight sm:text-[40px]">
          Histórico deste navegador.
        </h1>
        <p className="mt-3 max-w-2xl text-sm leading-7 text-ink-2">
          Os pedidos confirmados ficam salvos aqui, com o código e o status
          atualizados pela barraca. Não é preciso criar conta.
        </p>
      </header>

      <section className="mt-8">{renderContent()}</section>
    </main>
  );
}
