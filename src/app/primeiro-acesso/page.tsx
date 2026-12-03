import { requirePasswordChange } from "@/lib/auth";

import { ChangePasswordForm } from "./change-password-form";

export const metadata = {
  title: "Primeiro acesso",
};

export const dynamic = "force-dynamic";

export default async function FirstAccessPage() {
  const user = await requirePasswordChange();

  return (
    <main className="flex flex-1 items-center justify-center px-6 py-16">
      <div className="w-full max-w-lg">
        <div className="flex items-baseline justify-between border-b border-line pb-5">
          <span className="font-mono text-[13px] tracking-[0.2em]">BLIPO</span>
          <span className="mono-label">Primeiro acesso</span>
        </div>

        <div className="mt-8">
          <p className="mono-label">Você entrou com uma senha temporária</p>
          <h1 className="mt-3 font-display text-4xl leading-tight font-semibold tracking-tight">
            Defina sua senha definitiva
          </h1>
          <p className="mt-3 text-sm leading-6 text-ink-2">
            Por segurança, a senha temporária só serve para o primeiro acesso.
            Escolha uma nova senha para continuar no painel da{" "}
            <strong className="font-medium text-ink">{user.stallName}</strong>.
          </p>

          <dl className="mt-6 border border-line bg-surface px-4 py-3">
            <div>
              <dt className="mono-label">Responsável</dt>
              <dd className="mt-1 text-[12px] break-all">{user.email}</dd>
            </div>
          </dl>

          <ChangePasswordForm />
        </div>
      </div>
    </main>
  );
}
