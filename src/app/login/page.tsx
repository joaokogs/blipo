import Link from "next/link";

import { LoginForm } from "./login-form";

export const dynamic = "force-dynamic";

const messages: Record<string, string> = {
  sessao: "Sua sessão expirou. Entre novamente.",
  desabilitado: "O acesso desta barraca foi desabilitado pela organização.",
  convite:
    "O link de acesso é inválido ou expirou. Peça à organização para enviar um novo link.",
  recuperacao:
    "O link de redefinição é inválido ou expirou. Use “Esqueci minha senha” para pedir outro.",
};

const confirmations: Record<string, string> = {
  alterada:
    "Senha redefinida. Entre com a nova senha para acessar o painel.",
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ erro?: string; perfil?: string; senha?: string }>;
}) {
  const { erro, perfil, senha } = await searchParams;
  const isAdmin = perfil === "admin";
  const notice = erro ? messages[erro] : undefined;
  const confirmation = senha ? confirmations[senha] : undefined;

  return (
    <main className="grid min-h-screen flex-1 grid-cols-1 lg:grid-cols-[1fr_1fr]">
      <section className="hidden flex-col justify-between bg-ink px-12 py-12 text-paper lg:flex">
        <div className="flex items-baseline gap-3">
          <span className="font-mono text-[13px] tracking-[0.2em]">BLIPO</span>
          <span className="font-mono text-[10px] tracking-[0.14em] text-paper/50 uppercase">
            {isAdmin ? "Organização" : "Festival 2026"}
          </span>
        </div>

        <div className="max-w-lg">
          <p className="font-mono text-[10px] tracking-[0.14em] text-paper/50 uppercase">
            12 de outubro · Praça Central
          </p>
          <h1 className="mt-5 font-display text-5xl leading-[1.05] font-semibold tracking-tight">
            {isAdmin
              ? "Os acessos do festival em um só lugar."
              : "O festival inteiro no seu balcão."}
          </h1>
          <p className="mt-5 max-w-md text-sm leading-7 text-paper/60">
            {isAdmin
              ? "Libere barracas, gere senhas de acesso e acompanhe quem está no ar durante o festival."
              : "Publique o cardápio, acompanhe a fila de pedidos e chame o cliente quando estiver pronto."}
          </p>
        </div>

        <div className="grid grid-cols-3 gap-6 border-t border-paper/15 pt-6">
          {[
            ["08", "barracas"],
            ["320", "pedidos hoje"],
            ["12 min", "espera média"],
          ].map(([value, label]) => (
            <div key={label}>
              <p className="font-display text-2xl font-semibold">{value}</p>
              <p className="mt-1 font-mono text-[9px] tracking-[0.12em] text-paper/50 uppercase">
                {label}
              </p>
            </div>
          ))}
        </div>
      </section>

      <section className="flex flex-col justify-center px-6 py-14 sm:px-12">
        <div className="mx-auto w-full max-w-md">
          <div className="lg:hidden">
            <span className="font-mono text-[13px] tracking-[0.2em]">BLIPO</span>
          </div>

          <nav className="mt-10 flex w-fit gap-px border border-line bg-line lg:mt-0">
            <Link
              href="/login"
              className={
                isAdmin
                  ? "bg-paper px-4 py-2 text-[11px] text-ink-2 hover:text-ink"
                  : "bg-ink px-4 py-2 text-[11px] text-paper"
              }
            >
              Sou barraca
            </Link>
            <Link
              href="/login?perfil=admin"
              className={
                isAdmin
                  ? "bg-ink px-4 py-2 text-[11px] text-paper"
                  : "bg-paper px-4 py-2 text-[11px] text-ink-2 hover:text-ink"
              }
            >
              Sou organização
            </Link>
          </nav>

          <p className="mono-label mt-8">
            {isAdmin ? "Admin master" : "Acesso ao festival"}
          </p>
          <h2 className="mt-3 font-display text-4xl font-semibold tracking-tight">
            {isAdmin ? "Acesso da organização" : "Acesso da barraca"}
          </h2>
          <p className="mt-3 text-sm leading-6 text-ink-2">
            {isAdmin
              ? "Entre com a conta da organização para liberar e gerenciar o acesso das barracas."
              : "Entre com o e-mail e a senha de acesso da sua barraca."}
          </p>

          {notice ? (
            <p className="mt-6 border border-ink bg-surface-2 px-4 py-3 text-[12px] leading-5">
              {notice}
            </p>
          ) : null}

          {confirmation ? (
            <p
              role="status"
              className="mt-6 border border-line bg-surface px-4 py-3 text-[12px] leading-5"
            >
              {confirmation}
            </p>
          ) : null}

          <LoginForm />

          <p className="mt-6 text-[11px] text-ink-3">
            {isAdmin ? (
              <>
                Não é da organização?{" "}
                <Link href="/login" className="link-underline text-ink">
                  entrar como barraca
                </Link>
                .
              </>
            ) : (
              <>
                Primeiro acesso? Abra o link “Bem-vindo ao Blipo” enviado pela
                organização para definir sua senha e entrar no painel.
              </>
            )}
          </p>
        </div>
      </section>
    </main>
  );
}
