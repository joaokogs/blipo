import Link from "next/link";

import { getSessionUser } from "@/lib/auth";

async function hasStoreSession(): Promise<boolean> {
  try {
    return Boolean(await getSessionUser());
  } catch {
    // O cardápio público não depende da autenticação para funcionar.
    return false;
  }
}

export async function StoreHeader() {
  const hasSession = await hasStoreSession();

  return (
    <header className="border-b border-line bg-paper">
      <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-3 sm:px-8 sm:py-4">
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

        <div className="ml-auto flex items-center gap-3 sm:gap-5">
          {!hasSession ? (
            <nav aria-label="Suas compras" className="flex items-center gap-2">
              <Link href="/comprar/carrinho" className="btn-ghost whitespace-nowrap">
                Carrinho
              </Link>
              <Link href="/comprar/pedidos" className="btn-ghost whitespace-nowrap">
                Meus pedidos
              </Link>
            </nav>
          ) : null}
          <Link
            href="/"
            className="hidden text-[11px] text-ink-2 underline-offset-4 hover:text-ink hover:underline sm:inline"
          >
            Acesso das barracas
          </Link>
        </div>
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
