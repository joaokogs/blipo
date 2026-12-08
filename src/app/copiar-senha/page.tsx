import type { Metadata } from "next";

import { CopyPassword } from "./copy-password";

export const metadata: Metadata = {
  title: "Copiar senha",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

export const dynamic = "force-dynamic";

export default function CopyPasswordPage() {
  return (
    <main className="flex flex-1 items-center justify-center px-6 py-16">
      <div className="w-full max-w-lg">
        <div className="flex items-baseline justify-between border-b border-line pb-5">
          <span className="font-mono text-[13px] tracking-[0.2em]">BLIPO</span>
          <span className="mono-label">Copiar senha</span>
        </div>

        <CopyPassword />

        <noscript>
          <p className="mt-6 border border-line bg-surface px-4 py-3 text-[12px] leading-5 text-ink-2">
            Ative o JavaScript para abrir o atalho de cópia. A senha temporária
            continua disponível no e-mail.
          </p>
        </noscript>
      </div>
    </main>
  );
}
