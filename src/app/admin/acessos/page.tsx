import Link from "next/link";

import { AccessTable } from "@/components/access-table";
import { ReleasePanel } from "@/components/release-panel";
import { listAccessRows } from "@/lib/access";
import { requireAdmin } from "@/lib/auth";

export const metadata = {
  title: "Acessos",
};

const filters = [
  { id: "todas", label: "Todas" },
  { id: "com-acesso", label: "Com acesso" },
  { id: "pendentes", label: "Primeiro acesso pendente" },
  { id: "desabilitadas", label: "Desabilitadas" },
] as const;

export default async function AccessPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; erro?: string }>;
}) {
  await requireAdmin();

  const { status = "todas", erro } = await searchParams;
  const rows = await listAccessRows();

  const filtered = rows.filter((row) => {
    if (status === "com-acesso") return Boolean(row.email);
    if (status === "pendentes") return row.status === "Pendente";
    if (status === "desabilitadas") return !row.enabled;
    return true;
  });

  const counts = {
    total: rows.length,
    comAcesso: rows.filter((row) => row.email).length,
    pendentes: rows.filter((row) => row.status === "Pendente").length,
    desabilitadas: rows.filter((row) => !row.enabled).length,
  };

  return (
    <main className="flex-1 px-6 py-8 sm:px-10">
      <div className="mx-auto w-full max-w-[1500px]">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="mono-label">Gestão de acesso · Blipo</p>
            <h1 className="mt-2 font-display text-4xl font-semibold tracking-tight">
              Acessos
            </h1>
            <p className="mt-2 max-w-xl text-[12px] leading-5 text-ink-2">
              Libere o painel digitando o e-mail do responsável. O sistema envia
              um e-mail “Bem-vindo ao Blipo” com um link para a pessoa definir a
              própria senha. Nenhum link ou senha é exibido aqui.
            </p>
          </div>

          <div className="flex flex-wrap gap-6 border-t border-line pt-3 sm:border-t-0 sm:pt-0">
            {[
              [counts.total, "barracas"],
              [counts.comAcesso, "com acesso"],
              [counts.pendentes, "pendentes"],
              [counts.desabilitadas, "desabilitadas"],
            ].map(([value, label]) => (
              <div key={label}>
                <p className="font-display text-2xl font-semibold">{value}</p>
                <p className="mono-label mt-0.5">{label}</p>
              </div>
            ))}
          </div>
        </div>

        {erro ? (
          <p className="mt-6 border border-ink bg-surface-2 px-4 py-3 text-[12px]">
            {erro}
          </p>
        ) : null}

        <div className="mt-8 grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_380px]">
          <section className="min-w-0">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <nav className="flex flex-wrap gap-1">
                {filters.map((filter) => {
                  const active = status === filter.id;
                  const href =
                    filter.id === "todas"
                      ? "/admin/acessos"
                      : `/admin/acessos?status=${filter.id}`;

                  return (
                    <Link
                      key={filter.id}
                      href={href}
                      className={
                        active
                          ? "border border-ink bg-ink px-3 py-1.5 text-[11px] text-paper"
                          : "border border-line px-3 py-1.5 text-[11px] text-ink-2 hover:border-ink hover:text-ink"
                      }
                    >
                      {filter.label}
                    </Link>
                  );
                })}
              </nav>

              <p className="mono-label">
                {filtered.length} de {rows.length} barracas
              </p>
            </div>

            <AccessTable rows={filtered} />

            <p className="mt-3 text-[10px] leading-5 text-ink-3">
              Desabilitar bloqueia o painel e novos pedidos na hora. O histórico
              e os recebidos continuam salvos.
            </p>
          </section>

          <ReleasePanel rows={rows} />
        </div>
      </div>
    </main>
  );
}
