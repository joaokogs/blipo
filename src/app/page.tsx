import Link from "next/link";

export default function Home() {
  return (
    <main className="flex flex-1 flex-col">
      <header className="flex items-center justify-between border-b border-line px-6 py-5 sm:px-10">
        <div className="flex items-baseline gap-3">
          <span className="font-mono text-[13px] tracking-[0.2em]">BLIPO</span>
          <span className="mono-label hidden sm:inline">Sistema do festival</span>
        </div>
        <Link href="/login" className="btn-ghost">
          Entrar
        </Link>
      </header>

      <section className="flex flex-1 flex-col justify-center px-6 py-20 sm:px-10">
        <div className="mx-auto w-full max-w-5xl">
          <p className="mono-label">Acesso das barracas</p>
          <h1 className="mt-4 max-w-3xl font-display text-5xl leading-[1.02] font-semibold tracking-tight sm:text-7xl">
            O festival inteiro no seu balcão.
          </h1>
          <p className="mt-6 max-w-xl text-base leading-7 text-ink-2">
            Publique o cardápio, acompanhe a fila de pedidos e libere a retirada
            com o código do app. A organização libera o acesso da sua barraca por
            e-mail.
          </p>

          <div className="mt-10 flex flex-col gap-3 sm:flex-row">
            <Link href="/comprar" className="btn-primary">
              Ver barracas e pedir
            </Link>
            <Link
              href="/login"
              className="btn-ghost px-6 py-3.5 text-[13px]"
            >
              Entrar no painel
            </Link>
          </div>
          <p className="mt-3 text-[11px] text-ink-3">
            Organização?{" "}
            <Link
              href="/login?perfil=admin"
              className="link-underline text-ink-2 hover:text-ink"
            >
              Área da organização
            </Link>
          </p>

          <div className="mt-20 grid grid-cols-1 gap-px border-t border-line pt-6 sm:grid-cols-3">
            {[
              ["08", "barracas no festival"],
              ["320", "pedidos hoje"],
              ["12 min", "espera média"],
            ].map(([value, label]) => (
              <div key={label} className="py-4 sm:py-0">
                <p className="font-display text-3xl font-semibold">{value}</p>
                <p className="mt-1 text-xs text-ink-2">{label}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <footer className="border-t border-line px-6 py-5 text-[11px] text-ink-3 sm:px-10">
        Blipo · retirada apenas no balcão · acesso exclusivo das barracas
        cadastradas
      </footer>
    </main>
  );
}
