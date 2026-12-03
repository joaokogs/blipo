"use client";

import { useEffect } from "react";

import type { AccessGrant } from "@/lib/action-types";

import { CopyButton } from "./copy-button";

export function GrantDialog({
  grant,
  onClose,
}: {
  grant: AccessGrant;
  onClose: () => void;
}) {
  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        onClose();
      }
    }

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 p-4"
      role="presentation"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="grant-title"
        className="w-full max-w-md border border-ink bg-paper p-6"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="mono-label">Senha temporária gerada</p>
            <h2 id="grant-title" className="mt-2 font-display text-2xl font-semibold">
              {grant.stallName}
            </h2>
          </div>
          <button type="button" className="btn-ghost px-2 py-1" onClick={onClose}>
            Fechar
          </button>
        </div>

        <p className="mt-4 text-[12px] leading-5 text-ink-2">
          Envie esta senha para <strong className="text-ink">{grant.email}</strong>.
          Ela deixa de funcionar assim que a senha definitiva for criada.
        </p>

        <div className="mt-5 border border-line bg-surface px-4 py-4">
          <p className="mono-label">Senha temporária</p>
          <p className="mt-2 font-mono text-3xl font-semibold tracking-[0.2em]">
            {grant.password}
          </p>
        </div>

        <div className="mt-3 flex items-center justify-between gap-3">
          <span className="text-[11px] text-ink-3">
            {grant.emailSent
              ? "E-mail enviado."
              : `E-mail não enviado${grant.emailError ? `: ${grant.emailError}` : "."}`}
          </span>
          <CopyButton value={grant.password} label="Copiar senha" />
        </div>

        <p className="mt-5 border-t border-line pt-4 text-[10px] leading-5 text-ink-3">
          Esta senha não aparece de novo. Se perder, use “Reenviar” na lista de
          acessos para gerar outra.
        </p>
      </div>
    </div>
  );
}
