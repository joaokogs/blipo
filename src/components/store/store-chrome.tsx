import Link from "next/link";

export function StoreHeader() {
  return (
    <header className="border-b border-line bg-paper">
      <div className="mx-auto flex w-full max-w-6xl items-center justify-between gap-4 px-4 py-4 sm:px-8">
        <Link href="/comprar" className="flex items-center gap-3">
          <span className="flex size-8 items-center justify-center bg-ink font-mono text-[13px] font-medium text-paper">
            S
          </span>
          <span>
            <span className="block font-display text-[16px] leading-none font-semibold tracking-tight">
              Sabor &amp; Rua
            </span>
            <span className="mono-label mt-1 block">Festival de barracas</span>
          </span>
        </Link>

        <Link
          href="/"
          className="hidden text-[11px] text-ink-2 underline-offset-4 hover:text-ink hover:underline sm:inline"
        >
          Acesso das barracas
        </Link>
      </div>
    </header>
  );
}

export function StoreFooter() {
  return (
    <footer className="border-t border-line bg-paper">
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-2 px-4 py-6 text-[10px] leading-4 text-ink-3 sm:flex-row sm:items-center sm:justify-between sm:px-8">
        <span>Sabor &amp; Rua · cardápio do festival</span>
        <span>Retirada e pagamento no balcão da barraca</span>
      </div>
    </footer>
  );
}
