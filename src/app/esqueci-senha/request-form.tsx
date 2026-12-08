"use client";

import { useActionState } from "react";

import { requestPasswordReset } from "@/app/actions/auth";
import type { AuthActionState } from "@/lib/action-types";

const initialState: AuthActionState = {};

export function ResetRequestForm() {
  const [state, formAction, pending] = useActionState(
    requestPasswordReset,
    initialState,
  );

  return (
    <form action={formAction} className="mt-8 flex flex-col gap-5">
      {state.error ? (
        <p
          role="alert"
          className="border border-ink bg-surface-2 px-4 py-3 text-[12px] leading-5 text-ink"
        >
          {state.error}
        </p>
      ) : null}

      {state.success ? (
        <p
          role="status"
          className="border border-line bg-surface px-4 py-3 text-[12px] leading-5 text-ink"
        >
          {state.success}
        </p>
      ) : null}

      <label className="flex flex-col gap-2">
        <span className="mono-label">E-mail do responsável</span>
        <input
          className="field"
          type="email"
          name="email"
          autoComplete="email"
          placeholder="rafa@fumaca.com"
          required
        />
      </label>

      <button type="submit" className="btn-primary mt-1" disabled={pending}>
        {pending ? "Enviando…" : "Enviar link de redefinição"}
      </button>

      <p className="border-t border-line pt-5 text-[11px] leading-5 text-ink-3">
        Por segurança, a mesma mensagem aparece para qualquer e-mail informado.
        O link vale por tempo limitado e só redefine a senha desta conta.
      </p>
    </form>
  );
}
