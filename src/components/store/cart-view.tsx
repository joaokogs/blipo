"use client";

import Link from "next/link";
import { useEffect, useState, useSyncExternalStore } from "react";

import { loadBagStalls } from "@/app/actions/store-cart";
import {
  getStoredCartsServerSnapshot,
  getStoredCartsSnapshot,
  subscribeStoredCarts,
  type StoredCartEntry,
} from "@/lib/cart-storage";
import { formatBRL } from "@/lib/order-utils";
import { MAX_BAG_STALLS, type StoreStall } from "@/lib/storefront-types";

import { StoreLoadingNotice } from "./store-loading";

type CartLine = {
  id: string;
  name: string;
  quantity: number;
  priceCents: number;
};

type StallsLookup =
  | { status: "loading" }
  | { status: "error" }
  | { status: "ready"; stalls: StoreStall[] };

function summarizeCart(entry: StoredCartEntry, stall: StoreStall | undefined) {
  const items = new Map(
    (stall?.items ?? []).map((item) => [item.id.toLowerCase(), item]),
  );
  const lines: CartLine[] = [];
  let totalQuantity = 0;
  let removedQuantity = 0;
  let totalCents = 0;

  for (const [itemId, quantity] of Object.entries(entry.cart)) {
    totalQuantity += quantity;

    const item = items.get(itemId.toLowerCase());

    if (!item) {
      removedQuantity += quantity;
      continue;
    }

    lines.push({
      id: item.id,
      name: item.name,
      quantity,
      priceCents: item.priceCents,
    });
    totalCents += item.priceCents * quantity;
  }

  return { lines, totalQuantity, removedQuantity, totalCents };
}

function CartGroups({ entries }: { entries: StoredCartEntry[] }) {
  const [lookup, setLookup] = useState<StallsLookup>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;

    async function loadStalls() {
      const stallIds = entries.map((entry) => entry.stallId);
      const stalls: StoreStall[] = [];
      try {
        for (let index = 0; index < stallIds.length; index += MAX_BAG_STALLS) {
          const batch = await loadBagStalls(stallIds.slice(index, index + MAX_BAG_STALLS));
          if (!active) {
            return;
          }
          stalls.push(...batch);
        }
        setLookup({ status: "ready", stalls });
      } catch {
        if (active) {
          setLookup({ status: "error" });
        }
      }
    }

    void loadStalls();

    return () => {
      active = false;
    };
  }, [entries, attempt]);

  function retry() {
    setLookup({ status: "loading" });
    setAttempt((current) => current + 1);
  }

  if (lookup.status === "loading") {
    return <StoreLoadingNotice label="Carregando as barracas..." />;
  }

  if (lookup.status === "error") {
    return (
      <div className="max-w-2xl border border-line bg-surface-2 px-6 py-10">
        <p className="font-display text-[22px] font-semibold">
          Não foi possível carregar as sacolas agora.
        </p>
        <p className="mt-3 text-[12px] leading-6 text-ink-2">
          Suas sacolas continuam salvas neste navegador. Tente novamente em
          instantes.
        </p>
        <button type="button" onClick={retry} className="btn-ghost mt-6">
          Tentar novamente
        </button>
      </div>
    );
  }

  const stallsById = new Map(lookup.stalls.map((stall) => [stall.id, stall]));

  return (
    <div className="flex max-w-3xl flex-col gap-3">
      {entries.map((entry) => {
        const stall = stallsById.get(entry.stallId);
        const {
          lines,
          totalQuantity,
          removedQuantity,
          totalCents,
        } = summarizeCart(entry, stall);

        return (
          <article key={entry.stallId} className="border border-line bg-paper">
            <div className="flex flex-col gap-3 border-b border-line p-5 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="mono-label">{stall?.category ?? "Sacola salva"}</p>
                <h2 className="mt-1.5 font-display text-[23px] leading-tight font-semibold tracking-tight">
                  {stall?.name ?? "Barraca indisponível"}
                </h2>
                <p className="mt-1 text-[11px] text-ink-2">
                  {totalQuantity}{" "}
                  {totalQuantity === 1 ? "item na sacola" : "itens na sacola"}
                </p>
              </div>

              {stall ? (
                <Link
                  href={`/comprar/${entry.stallId}?sacola=1#sacola`}
                  className="btn-ghost shrink-0 self-start sm:self-auto"
                >
                  Continuar pedido →
                </Link>
              ) : (
                <span className="self-start border border-line px-2 py-1 font-mono text-[9px] tracking-[0.08em] text-ink-3 uppercase">
                  Não disponível
                </span>
              )}
            </div>

            {lines.length > 0 ? (
              <div className="p-5">
                <ul>
                  {lines.map((line) => (
                    <li
                      key={line.id}
                      className="flex items-baseline justify-between gap-3 border-b border-line py-2 first:pt-0 last:border-b-0 last:pb-0"
                    >
                      <span className="min-w-0 truncate text-[12px]">
                        {line.quantity} × {line.name}
                      </span>
                      <span className="font-mono text-[10px] whitespace-nowrap text-ink-2">
                        {formatBRL(line.priceCents * line.quantity)}
                      </span>
                    </li>
                  ))}
                </ul>

                <div className="mt-4 flex items-baseline justify-between border-t border-line pt-3">
                  <span className="mono-label">Subtotal atual</span>
                  <span className="font-display text-[21px] font-semibold">
                    {formatBRL(totalCents)}
                  </span>
                </div>
              </div>
            ) : null}

            {removedQuantity > 0 ? (
              <p className="border-t border-line px-5 py-3 text-[10px] leading-4 text-ink-2">
                {stall ? (
                  <>
                    {removedQuantity}{" "}
                    {removedQuantity === 1 ? "item saiu" : "itens saíram"} do
                    cardápio e não estão incluídos no subtotal. Abra a sacola
                    para revisar.
                  </>
                ) : (
                  "Esta barraca não está mais disponível no festival."
                )}
              </p>
            ) : null}
          </article>
        );
      })}
    </div>
  );
}

export function StoreCartView() {
  const stored = useSyncExternalStore(
    subscribeStoredCarts,
    getStoredCartsSnapshot,
    getStoredCartsServerSnapshot,
  );

  const totalQuantity = stored.entries.reduce(
    (total, entry) =>
      total + Object.values(entry.cart).reduce((sum, quantity) => sum + quantity, 0),
    0,
  );
  const cartKey = stored.entries.map((entry) => entry.stallId).join("|");

  function renderContent() {
    if (stored.status === "loading") {
      return <StoreLoadingNotice label="Carregando sua sacola..." />;
    }

    if (stored.status === "unavailable") {
      return (
        <div className="max-w-2xl border border-line bg-surface-2 px-6 py-10">
          <p className="font-display text-[22px] font-semibold">
            Não foi possível ler as sacolas deste navegador.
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

    if (stored.entries.length === 0) {
      return (
        <div className="max-w-2xl border border-line bg-surface-2 px-6 py-10">
          <p className="font-display text-[22px] font-semibold">
            Sua sacola está vazia.
          </p>
          <p className="mt-3 text-[12px] leading-6 text-ink-2">
            Escolha uma barraca, monte sua sacola e continue o pedido por aqui.
          </p>
          <Link href="/comprar" className="btn-primary mt-6">
            Ver barraquinhas
          </Link>
        </div>
      );
    }

    return <CartGroups key={cartKey} entries={stored.entries} />;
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
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <p className="mono-label">Seu carrinho</p>
          {totalQuantity > 0 ? (
            <span className="mono-label">
              {totalQuantity} {totalQuantity === 1 ? "item" : "itens"}
            </span>
          ) : null}
        </div>
        <h1 className="mt-4 max-w-3xl font-display text-[36px] leading-[1.02] font-semibold tracking-tight sm:text-[40px]">
          Sacolas salvas neste navegador.
        </h1>
        <p className="mt-3 max-w-2xl text-sm leading-7 text-ink-2">
          Cada barraca tem sua própria sacola. Continue o pedido para revisar os
          itens e confirmar a retirada no balcão.
        </p>
      </header>

      <section className="mt-8">{renderContent()}</section>
    </main>
  );
}
