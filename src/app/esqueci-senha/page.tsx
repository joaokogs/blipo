import Link from "next/link";

import { ResetRequestForm } from "./request-form";

export const metadata = {
  title: "Esqueci minha senha",
};

export const dynamic = "force-dynamic";

export default function ForgotPasswordPage() {
  return (
    <main className="flex flex-1 items-center justify-center px-6 py-16">
      <div className="w-full max-w-lg">
        <div className="flex items-baseline justify-between border-b border-line pb-5">
          <span className="font-mono text-[13px] tracking-[0.2em]">BLIPO</span>
          <span className="mono-label">Recuperação de acesso</span>
        </div>

        <div className="mt-8">
          <p className="mono-label">Esqueci minha senha</p>
          <h1 className="mt-3 font-display text-4xl leading-tight font-semibold tracking-tight">
            Redefina o acesso da sua conta
          </h1>
          <p className="mt-3 text-sm leading-6 text-ink-2">
            Informe o e-mail usado no painel. Se ele estiver cadastrado, você
            recebe um link para definir uma nova senha. O link não abre o painel:
            ele serve apenas para redefinir a senha.
          </p>

          <ResetRequestForm />

          <p className="mt-6 text-[11px] text-ink-3">
            Lembrou a senha?{" "}
            <Link href="/login" className="link-underline text-ink">
              voltar ao login
            </Link>
            .
          </p>
        </div>
      </div>
    </main>
  );
}
