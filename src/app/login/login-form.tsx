"use client";

import Link from "next/link";
import { useActionState } from "react";

import { login } from "@/app/actions/auth";
import type { AuthActionState } from "@/lib/action-types";

const initialState: AuthActionState = {};

export function LoginForm() {
  const [state, formAction, pending] = useActionState(login, initialState);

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

      <label className="flex flex-col gap-2">
        <span className="mono-label">Senha</span>
        <input
          className="field"
          type="password"
          name="password"
          autoComplete="current-password"
          placeholder="••••••••"
          required
        />
      </label>

      <div className="flex items-center justify-between text-[11px] text-ink-2">
        <label className="flex items-center gap-2">
          <input type="checkbox" name="remember" className="size-3.5 accent-ink" />
          Manter conectado
        </label>
        <Link href="/esqueci-senha" className="link-underline text-ink-2">
          Esqueci minha senha
        </Link>
      </div>

      <button type="submit" className="btn-primary mt-1" disabled={pending}>
        {pending ? "Entrando…" : "Entrar no painel"}
      </button>

      <p className="border-t border-line pt-5 text-[11px] leading-5 text-ink-3">
        O painel é exclusivo das barracas cadastradas no festival. Clientes não
        precisam de conta.
      </p>
    </form>
  );
}
