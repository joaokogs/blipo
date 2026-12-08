import Link from "next/link";

import { resetPassword } from "@/app/actions/auth";
import { ChangePasswordForm } from "@/app/primeiro-acesso/change-password-form";
import { getRecoverySessionUser } from "@/lib/auth";

export const metadata = {
  title: "Redefinir senha",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

export default async function ResetPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ erro?: string }>;
}) {
  const { erro } = await searchParams;
  const user = erro === "link" ? null : await getRecoverySessionUser();

  return (
    <main className="flex flex-1 items-center justify-center px-6 py-16">
      <div className="w-full max-w-lg">
        <div className="flex items-baseline justify-between border-b border-line pb-5">
          <span className="font-mono text-[13px] tracking-[0.2em]">BLIPO</span>
          <span className="mono-label">Redefinir senha</span>
        </div>

        {user ? (
          <div className="mt-8">
            <p className="mono-label">Link de recuperação</p>
            <h1 className="mt-3 font-display text-4xl leading-tight font-semibold tracking-tight">
              Defina sua nova senha
            </h1>
            <p className="mt-3 text-sm leading-6 text-ink-2">
              {user.role === "admin" ? (
                <>
                  Escolha uma nova senha para a conta da organização. O link é
                  temporário e não mantém você conectado ao painel.
                </>
              ) : (
                <>
                  Escolha uma nova senha para o acesso da{" "}
                  <strong className="font-medium text-ink">
                    {user.stallName}
                  </strong>
                  . Se o primeiro acesso ainda estava pendente, a troca
                  obrigatória também é liberada.
                </>
              )}
            </p>

            <dl className="mt-6 border border-line bg-surface px-4 py-3">
              <div>
                <dt className="mono-label">Responsável</dt>
                <dd className="mt-1 text-[12px] break-all">{user.email}</dd>
              </div>
            </dl>

            <ChangePasswordForm
              action={resetPassword}
              submitLabel="Salvar nova senha"
              footnote="Ao salvar, o link deixa de valer e as outras sessões abertas nesta conta são encerradas. Você volta ao login para entrar com a nova senha."
            />
          </div>
        ) : (
          <div className="mt-8">
            <p className="mono-label">Link de recuperação</p>
            <h1 className="mt-3 font-display text-4xl leading-tight font-semibold tracking-tight">
              Link inválido ou expirado
            </h1>
            <p className="mt-3 text-sm leading-6 text-ink-2">
              Este link de redefinição não é mais válido. Ele pode ter expirado,
              já ter sido usado ou o acesso da conta pode ter mudado.
            </p>

            <div className="mt-6 flex flex-col gap-3 border border-line bg-surface px-4 py-4 text-[12px] leading-5 text-ink-2">
              <p>
                Peça um novo link em{" "}
                <Link href="/esqueci-senha" className="link-underline text-ink">
                  Esqueci minha senha
                </Link>
                .
              </p>
              <p>
                Também é possível{" "}
                <Link href="/login" className="link-underline text-ink">
                  voltar ao login
                </Link>{" "}
                e entrar com a senha atual.
              </p>
            </div>
          </div>
        )}
      </div>
    </main>
  );
}
