"use client";

import { useState } from "react";

type CopyStatus = "idle" | "copied" | "select";

export function CopyButton({
  value,
  label = "Copiar",
  fallbackTargetId,
}: {
  value: string;
  label?: string;
  fallbackTargetId?: string;
}) {
  const [status, setStatus] = useState<CopyStatus>("idle");

  async function handleCopy() {
    try {
      if (!navigator.clipboard) {
        throw new Error("Clipboard indisponível");
      }

      await navigator.clipboard.writeText(value);
      setStatus("copied");
      window.setTimeout(() => setStatus("idle"), 1600);
    } catch {
      // Sem clipboard (contexto inseguro, permissão negada ou navegador
      // antigo): selecionamos o texto de destino para a cópia manual.
      const target = fallbackTargetId
        ? document.getElementById(fallbackTargetId)
        : null;

      if (target) {
        const range = document.createRange();
        range.selectNodeContents(target);
        const selection = window.getSelection();
        selection?.removeAllRanges();
        selection?.addRange(range);
        setStatus("select");
        window.setTimeout(() => setStatus("idle"), 4000);
        return;
      }

      setStatus("idle");
    }
  }

  return (
    <button type="button" className="btn-ghost" onClick={handleCopy}>
      {status === "copied"
        ? "Copiado"
        : status === "select"
          ? "Selecione a senha"
          : label}
    </button>
  );
}
