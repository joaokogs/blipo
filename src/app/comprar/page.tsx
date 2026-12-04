import Link from "next/link";

import { formatBRL } from "@/lib/order-utils";
import { listStorefront } from "@/lib/storefront";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Festival Sabor & Rua",
  description:
    "Escolha uma barraca, monte sua sacola e retire no balcão do festival.",
};

function storefrontHref(input: { query?: string; category?: string }): string {
  const params = new URLSearchParams();

  if (input.query) {
    params.set("q", input.query);
  }

  if (input.category) {
    params.set("categoria", input.category);
  }

  const search = params.toString();

  return search ? `/comprar?${search}` : "/comprar";
}

export default async function StorefrontPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string | string[]; categoria?: string | string[] }>;
}) {
  const { q, categoria } = await searchParams;
  const query = (typeof q === "string" ? q : q?.[0])?.trim().slice(0, 120) ?? "";
  const category = (typeof categoria === "string" ? categoria : categoria?.[0])?.trim() ?? "";
  const { stalls, categories } = await listStorefront({
    query,
    category,
  });

  return (
    <main className="mx-auto w-full max-w-6xl px-4 pb-16 sm:px-8">
      <section className="border-b border-line py-12 sm:py-16">
        <p className="mono-label">Cardápio do festival</p>
        <h1 className="mt-4 max-w-3xl font-display text-[40px] leading-[1.02] font-semibold tracking-tight sm:text-[48px]">
          Festival Sabor &amp; Rua
        </h1>
        <p className="mt-5 max-w-2xl text-sm leading-7 text-ink-2 sm:text-base">
          Escolha uma barraca, monte sua sacola e retire no balcão. O pagamento é
          feito diretamente na barraca, na hora da retirada.
        </p>

        <form action="/comprar" method="get" className="mt-8 max-w-2xl">
          {category ? (
            <input type="hidden" name="categoria" value={category} />
          ) : null}
          <label htmlFor="busca-barracas" className="mono-label">
            Buscar barraca ou item
          </label>
          <div className="mt-2 flex gap-2">
            <div className="relative flex-1">
              <svg
                aria-hidden="true"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.6"
                className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-3"
              >
                <circle cx="11" cy="11" r="6.5" />
                <path d="m16 16 4 4" />
              </svg>
              <input
                id="busca-barracas"
                name="q"
                type="search"
                maxLength={120}
                defaultValue={query}
                placeholder="Costela, café, taco..."
                className="field pl-9!"
              />
            </div>
            <button type="submit" className="btn-primary px-5">
              Buscar
            </button>
          </div>
        </form>
      </section>

      <nav
        aria-label="Categorias das barracas"
        className="mt-6 flex flex-wrap gap-1"
      >
        <Link
          href={storefrontHref({ query })}
          className={
            category
              ? "border border-line px-3 py-1.5 text-[11px] text-ink-2 hover:border-ink hover:text-ink"
              : "border border-ink bg-ink px-3 py-1.5 text-[11px] text-paper"
          }
        >
          Todas
        </Link>

        {categories.map((item) => {
          const isActive = category === item;

          return (
            <Link
              key={item}
              href={storefrontHref({ query, category: item })}
              className={
                isActive
                  ? "border border-ink bg-ink px-3 py-1.5 text-[11px] text-paper"
                  : "border border-line px-3 py-1.5 text-[11px] text-ink-2 hover:border-ink hover:text-ink"
              }
            >
              {item}
            </Link>
          );
        })}
      </nav>

      <div className="mt-8 flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="font-display text-[24px] font-semibold tracking-tight">
          Barraquinhas
        </h2>
        <p className="mono-label">
          {stalls.length} {stalls.length === 1 ? "barraca aberta" : "barracas abertas"}
        </p>
      </div>

      {stalls.length === 0 ? (
        <section className="mt-4 border border-line bg-surface-2 px-6 py-14 text-center">
          <p className="font-display text-[24px] font-semibold">
            Nenhuma barraca encontrada.
          </p>
          <p className="mx-auto mt-2 max-w-md text-[12px] leading-5 text-ink-2">
            {query || category
              ? "Tente outro nome de item ou veja todas as categorias do festival."
              : "As barracas habilitadas aparecem aqui assim que o cardápio estiver publicado."}
          </p>
          {query || category ? (
            <Link href="/comprar" className="btn-ghost mt-6">
              Limpar busca
            </Link>
          ) : null}
        </section>
      ) : (
        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {stalls.map((stall, index) => (
            <Link
              key={stall.id}
              href={`/comprar/${stall.id}`}
              className="group flex min-h-[250px] flex-col border border-line bg-paper p-5 transition-colors hover:border-ink"
            >
              <div className="flex items-start justify-between gap-3">
                <span className="font-mono text-[10px] text-ink-3">
                  {String(index + 1).padStart(2, "0")}
                </span>
                <span className="inline-flex border border-ink px-2 py-1 font-mono text-[9px] tracking-[0.08em] uppercase">
                  Aberto
                </span>
              </div>

              <p className="mono-label mt-6">{stall.category ?? "Barraca"}</p>
              <h3 className="mt-2 font-display text-[27px] leading-tight font-semibold tracking-tight">
                {stall.name}
              </h3>
              <p className="mt-2 text-[11px] text-ink-2">
                {stall.availableItemCount > 0
                  ? `${stall.availableItemCount} ${
                      stall.availableItemCount === 1
                        ? "item disponível"
                        : "itens disponíveis"
                    }`
                  : "Cardápio em preparação"}
              </p>

              <div className="mt-auto border-t border-line pt-4">
                {stall.featuredItem ? (
                  <div className="flex items-baseline justify-between gap-3">
                    <span className="truncate text-[12px]">
                      {stall.featuredItem.name}
                    </span>
                    <span className="font-mono text-[11px] whitespace-nowrap">
                      {formatBRL(stall.featuredItem.priceCents)}
                    </span>
                  </div>
                ) : (
                  <span className="text-[11px] text-ink-3">
                    Nenhum item disponível agora
                  </span>
                )}

                <div className="mt-5 flex items-center justify-between">
                  <span className="mono-label">Ver cardápio</span>
                  <span className="transition-transform group-hover:translate-x-1">
                    →
                  </span>
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}
    </main>
  );
}
