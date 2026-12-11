import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";

import { StallOrderResume } from "@/components/store/stall-order-resume";
import { StallStore } from "@/components/store/stall-store";
import { getStoreStall } from "@/lib/storefront";

export const dynamic = "force-dynamic";

const getStall = cache(getStoreStall);

export async function generateMetadata({
  params,
}: {
  params: Promise<{ stallId: string }>;
}): Promise<Metadata> {
  const { stallId } = await params;
  const stall = await getStall(stallId);

  if (!stall) {
    return { title: "Barraca não encontrada" };
  }

  return {
    title: stall.name,
    description: `Cardápio de ${stall.name} no Festival Sabor & Rua. Retirada e pagamento no balcão.`,
  };
}

export default async function StallPage({
  params,
  searchParams,
}: {
  params: Promise<{ stallId: string }>;
  searchParams: Promise<{ sacola?: string | string[] }>;
}) {
  const [{ stallId }, query] = await Promise.all([params, searchParams]);
  const stall = await getStall(stallId);

  if (!stall) {
    notFound();
  }

  const openedFromCart =
    (typeof query.sacola === "string" ? query.sacola : query.sacola?.[0]) === "1";

  return (
    <main className="mx-auto w-full max-w-6xl px-4 pb-28 sm:px-8 lg:pb-16">
      {openedFromCart ? null : <StallOrderResume stallId={stall.id} />}

      <div className="pt-6">
        <Link
          href="/comprar"
          className="text-[11px] text-ink-2 underline-offset-4 hover:text-ink hover:underline"
        >
          ← Todas as barraquinhas
        </Link>
      </div>

      <header className="mt-6 border-b border-line pb-7">
        <div className="flex flex-wrap items-center gap-2">
          <span className="mono-label">{stall.category ?? "Barraca"}</span>
          <span className="inline-flex border border-ink px-2 py-1 font-mono text-[9px] tracking-[0.08em] uppercase">
            Aberto
          </span>
        </div>
        <h1 className="mt-4 font-display text-[36px] leading-[1.02] font-semibold tracking-tight sm:text-[40px]">
          {stall.name}
        </h1>
        <p className="mt-3 text-sm text-ink-2">
          Retirada no balcão · pagamento na barraca
        </p>
      </header>

      <StallStore stall={stall} />
    </main>
  );
}
