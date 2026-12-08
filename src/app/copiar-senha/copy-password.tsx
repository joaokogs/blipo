"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";

import { CopyButton } from "@/components/copy-button";

import { revealTempPassword } from "./actions";

type UiState =
  | { status: "reading" }
  | { status: "missing" }
  | { status: "expired" }
  | { status: "invalid" }
  | { status: "ready"; password: string };

function LoginLink() {
  return (
    <Link href="/login" className="btn-primary mt-6">
      Entrar no Blipo
    </Link>
  );
}

export function CopyPassword() {
  const [state, setState] = useState<UiState>({ status: "reading" });
  // O hash é lido uma única vez e apagado do histórico antes da chamada. O ref
  // mantém o token entre as duas montagens do StrictMode em desenvolvimento.
  const tokenRef = useRef<string | null>(null);

  useEffect(() => {
    const token =
      tokenRef.current ?? window.location.hash.replace(/^#/, "").trim();
    tokenRef.current = token;

    if (window.location.hash) {
      window.history.replaceState(
        null,
        "",
        window.location.pathname + window.location.search,
      );
    }

    if (!token) {
      setState({ status: "missing" });
      return;
    }

    let active = true;

    revealTempPassword(token).then(
      (result) => {
        if (active) {
          setState(result);
        }
      },
      () => {
        if (active) {
          setState({ status: "invalid" });
        }
      },
    );

    return () => {
      active = false;
    };
  }, []);

  if (state.status === "reading") {
    return (
      <div className="mt-8">
        <p className="mono-label">Senha temporária</p>
        <h1 className="mt-3 font-display text-4xl leading-tight font-semibold tracking-tight">
          Lendo o link…
        </h1>
        <p className="mt-3 text-sm leading-6 text-ink-2" role="status">
          Estamos abrindo o atalho do e-mail. Isso leva só um instante.
        </p>
      </div>
    );
  }

  if (state.status === "ready") {
    return (
      <div className="mt-8">
        <p className="mono-label">Senha temporária</p>
        <h1 className="mt-3 font-display text-4xl leading-tight font-semibold tracking-tight">
          Sua senha para copiar
        </h1>
        <p className="mt-3 text-sm leading-6 text-ink-2">
          Copie a senha e entre no Blipo. O atalho vale por 24 horas; a senha
          continua válida no e-mail até a troca pela senha definitiva.
        </p>

        <div className="mt-6 border border-line bg-surface-2 px-4 py-4">
          <p className="mono-label">Senha temporária</p>
          <p
            id="temp-password-value"
            className="mt-2 font-mono text-2xl font-semibold tracking-[0.16em] break-all select-all"
          >
            {state.password}
          </p>
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
          <span className="text-[10px] leading-4 text-ink-3">
            Se a cópia automática não funcionar, a senha fica selecionada para
            copiar manualmente.
          </span>
          <CopyButton
            value={state.password}
            label="Copiar senha"
            fallbackTargetId="temp-password-value"
          />
        </div>

        <div className="mt-6 flex flex-col items-start gap-3">
          <LoginLink />
          <p className="text-[11px] leading-5 text-ink-3">
            Esta página não guarda a senha: ao atualizar ou sair, copie
            novamente pelo e-mail.
          </p>
        </div>
      </div>
    );
  }

  const message =
    state.status === "missing"
      ? {
          title: "Link incompleto",
          body: "Este endereço não inclui o código de cópia. Abra novamente o botão “Copiar senha” do e-mail.",
        }
      : state.status === "expired"
        ? {
            title: "Atalho expirado",
            body: "Este atalho de cópia expirou. A senha temporária continua no e-mail; use-a por lá ou peça uma nova à organização.",
          }
        : {
            title: "Link inválido",
            body: "Não foi possível usar este atalho. Use a senha temporária que está no e-mail ou peça uma nova à organização.",
          };

  return (
    <div className="mt-8">
      <p className="mono-label">Senha temporária</p>
      <h1 className="mt-3 font-display text-4xl leading-tight font-semibold tracking-tight">
        {message.title}
      </h1>
      <p className="mt-3 text-sm leading-6 text-ink-2" role="status">
        {message.body}
      </p>

      <div className="mt-6 flex flex-col items-start gap-3 border border-line bg-surface px-4 py-4">
        <LoginLink />
        <p className="text-[11px] leading-5 text-ink-2">
          No primeiro acesso, entre com a senha temporária do e-mail e defina a
          senha definitiva.
        </p>
      </div>
    </div>
  );
}
