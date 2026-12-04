import Link from "next/link";

export default function StoreNotFound() {
  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-16 sm:px-8 sm:py-24">
      <div className="max-w-2xl border border-line bg-surface-2 px-6 py-12 sm:px-10">
        <p className="mono-label">Não encontrado</p>
        <h1 className="mt-4 font-display text-[36px] leading-[1.04] font-semibold tracking-tight sm:text-[44px]">
          Essa página saiu do cardápio.
        </h1>
        <p className="mt-4 max-w-lg text-[12px] leading-6 text-ink-2">
          A barraca pode ter sido desabilitada ou o link do pedido está incorreto.
          Volte para a lista de barraquinhas para continuar.
        </p>
        <Link href="/comprar" className="btn-primary mt-8">
          Ver barraquinhas
        </Link>
      </div>
    </main>
  );
}
