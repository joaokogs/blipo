"use client";

import { useActionState } from "react";

import { changePassword } from "@/app/actions/auth";
import type { AuthActionState } from "@/lib/action-types";

const initialState: AuthActionState = {};

type PasswordAction = (
  state: AuthActionState,
  formData: FormData,
) => Promise<AuthActionState>;

type ChangePasswordFormProps = {
  action?: PasswordAction;
  submitLabel?: string;
  footnote?: string;
};

export function ChangePasswordForm({
  action = changePassword,
  submitLabel = "Definir senha e entrar",
  footnote = "Ao definir a senha, as outras sessões abertas nesta conta são encerradas.",
}: ChangePasswordFormProps) {
  const [state, formAction, pending] = useActionState(action, initialState);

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

      <label className="flex flex-col gap-2">
        <span className="mono-label">Nova senha</span>
        <input
          className="field"
          type="password"
          name="password"
          autoComplete="new-password"
          minLength={8}
          placeholder="Mínimo de 8 caracteres"
          required
        />
      </label>

      <label className="flex flex-col gap-2">
        <span className="mono-label">Confirmar nova senha</span>
        <input
          className="field"
          type="password"
          name="confirm"
          autoComplete="new-password"
          minLength={8}
          placeholder="Repita a nova senha"
          required
        />
      </label>

      <button type="submit" className="btn-primary mt-1" disabled={pending}>
        {pending ? "Salvando…" : submitLabel}
      </button>

      <p className="border-t border-line pt-5 text-[11px] leading-5 text-ink-3">
        {footnote}
      </p>
    </form>
  );
}
