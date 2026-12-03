import { logout } from "@/app/actions/auth";
import { requireStallUser } from "@/lib/auth";

export const metadata = {
  title: "Painel da barraca",
};

export const dynamic = "force-dynamic";

export default async function StallPanelPage() {
  const user = await requireStallUser();

  return (
    <div className="flex flex-1 flex-col">
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-line px-6 py-4 sm:px-10">
        <div className="flex items-baseline gap-4">
          <span className="font-mono text-[13px] tracking-[0.2em]">BLIPO</span>
          <span className="mono-label hidden sm:inline">Painel da barraca</span>
        </div>

        <div className="flex items-center gap-4">
          <div className="text-right">
            <p className="text-[13px] font-medium">{user.stallName}</p>
            <p className="text-[10px] text-ink-3">{user.email}</p>
          </div>
          <span className="inline-flex items-center gap-2 border border-line px-3 py-1.5 text-[10px] tracking-[0.1em] uppercase">
            <span className="size-1.5 rounded-full bg-ink" />
            Acesso ativo
          </span>
          <form action={logout}>
            <button type="submit" className="btn-ghost">
              Sair
            </button>
          </form>
        </div>
      </header>

      <main className="flex-1 px-6 py-10 sm:px-10">
        <div className="mx-auto w-full max-w-6xl">
          <p className="mono-label">Sábado, 12 de outubro · 20h41</p>
          <h1 className="mt-3 font-display text-4xl font-semibold tracking-tight">
            Painel da {user.stallName}
          </h1>
          <p className="mt-2 max-w-xl text-sm leading-6 text-ink-2">
            Sua senha definitiva está ativa. A fila de pedidos e o cardápio
            entram nas próximas etapas do projeto.
          </p>

          <div className="mt-10 grid grid-cols-1 gap-6 lg:grid-cols-2">
            <section className="border border-line bg-surface p-6">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-xl font-semibold">Fila de pedidos</h2>
                <span className="mono-label">Em construção</span>
              </div>
              <p className="mt-3 text-sm leading-6 text-ink-2">
                Aqui a barraca vai ver os pedidos pagos, marcar como pronto e
                liberar a retirada pelo código.
              </p>
              <div className="mt-8 space-y-px border border-line bg-paper">
                {["Recebido", "Em preparo", "Pronto para retirada"].map(
                  (step, index) => (
                    <div
                      key={step}
                      className="flex items-center justify-between gap-4 border-b border-line px-4 py-3 last:border-b-0"
                    >
                      <span className="text-[13px]">{step}</span>
                      <span className="font-mono text-[10px] text-ink-3">
                        0{index + 1}
                      </span>
                    </div>
                  ),
                )}
              </div>
            </section>

            <section className="border border-line bg-surface p-6">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-xl font-semibold">Cardápio</h2>
                <span className="mono-label">Em construção</span>
              </div>
              <p className="mt-3 text-sm leading-6 text-ink-2">
                Publicar itens, preços e disponibilidade direto no app do
                festival, com atualização na hora.
              </p>
              <div className="mt-8 grid grid-cols-3 gap-px border border-line bg-line">
                {[
                  ["06", "itens"],
                  ["04", "disponíveis"],
                  ["02", "esgotados"],
                ].map(([value, label]) => (
                  <div key={label} className="bg-paper px-4 py-5">
                    <p className="font-display text-2xl font-semibold">{value}</p>
                    <p className="mt-1 text-[10px] text-ink-3">{label}</p>
                  </div>
                ))}
              </div>
            </section>
          </div>

          <p className="mt-8 text-[11px] leading-5 text-ink-3">
            Desabilitar o acesso bloqueia o painel e novos pedidos na hora, sem
            apagar o histórico da barraca. Isso é feito pela organização.
          </p>
        </div>
      </main>
    </div>
  );
}
