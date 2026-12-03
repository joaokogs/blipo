"use client";

import { useActionState, useState } from "react";

import { releaseAccess } from "@/app/actions/access";
import type { AccessActionState, AccessRow } from "@/lib/action-types";
import { formatDateTime } from "@/lib/format";

import { CopyButton } from "./copy-button";

const initialState: AccessActionState = {};

type Mode = "existing" | "new";

export function ReleasePanel({ rows }: { rows: AccessRow[] }) {
  const [state, formAction, pending] = useActionState(releaseAccess, initialState);
  const [mode, setMode] = useState<Mode>("existing");
  const [selectedId, setSelectedId] = useState("");
  const [email, setEmail] = useState("");

  const selected = rows.find((row) => row.stallId === selectedId) ?? null;

  function switchMode(nextMode: Mode) {
    setMode(nextMode);
    setEmail("");
    setSelectedId("");
  }

  function selectStall(stallId: string) {
    setSelectedId(stallId);
    const row = rows.find((item) => item.stallId === stallId);
    setEmail(row?.email ?? "");
  }

  return (
    <aside className="flex h-fit flex-col border border-line bg-surface">
      <div className="grid grid-cols-2 gap-px border-b border-line bg-line">
        {(
          [
            ["existing", "Barraca existente"],
            ["new", "Nova barraca"],
          ] as const
        ).map(([value, label]) => (
          <button
            key={value}
            type="button"
            onClick={() => switchMode(value)}
            className={
              mode === value
                ? "bg-paper px-4 py-3 text-[11px] font-medium"
                : "bg-surface px-4 py-3 text-[11px] text-ink-2 hover:text-ink"
            }
          >
            {label}
          </button>
        ))}
      </div>

      <div className="border-b border-line px-5 py-5">
        <p className="mono-label">Liberar acesso</p>
        <h2 className="mt-2 font-display text-xl font-semibold">
          {mode === "new" ? "Cadastrar barraca" : "Enviar senha temporária"}
        </h2>
        <p className="mt-2 text-[12px] leading-5 text-ink-2">
          {mode === "new"
            ? "Cadastre a barraca e já libere o primeiro acesso do responsável."
            : "Escolha a barraca e confirme o e-mail de quem vai receber a senha."}
        </p>
      </div>

      <form action={formAction} className="flex flex-col gap-4 px-5 py-5">
        {mode === "existing" ? (
          <>
            <label className="flex flex-col gap-2">
              <span className="mono-label">Barraca</span>
              <select
                className="field"
                name="stallId"
                value={selectedId}
                onChange={(event) => selectStall(event.target.value)}
                required
              >
                <option value="">Selecione a barraca</option>
                {rows.map((row) => (
                  <option key={row.stallId} value={row.stallId}>
                    {row.stallName}
                  </option>
                ))}
              </select>
            </label>

            {selected ? (
              <div className="border border-line bg-paper px-3 py-3">
                <div className="flex items-center justify-between gap-3">
                  <p className="text-[12px] font-medium">{selected.stallName}</p>
                  <span className="inline-flex items-center gap-2 text-[10px]">
                    <span
                      className={
                        selected.enabled
                          ? "size-1.5 rounded-full bg-ink"
                          : "size-1.5 rounded-full border border-ink-3"
                      }
                    />
                    {selected.enabled ? "Ativa" : "Desabilitada"}
                  </span>
                </div>
                <p className="mt-1 text-[10px] text-ink-3">
                  {selected.category ?? "Sem categoria"} · senha {selected.status.toLowerCase()}
                </p>
                <p className="mt-1 text-[10px] text-ink-3">
                  Último envio: {formatDateTime(selected.lastSentAt)}
                </p>
              </div>
            ) : null}
          </>
        ) : (
          <>
            <label className="flex flex-col gap-2">
              <span className="mono-label">Nome da barraca</span>
              <input
                className="field"
                name="newStallName"
                placeholder="Ex.: Pastel do Zé"
                required
              />
            </label>
            <label className="flex flex-col gap-2">
              <span className="mono-label">Categoria</span>
              <input
                className="field"
                name="newStallCategory"
                placeholder="Ex.: Pastéis"
              />
            </label>
            <input type="hidden" name="stallId" value="new" />
          </>
        )}

        <label className="flex flex-col gap-2">
          <span className="mono-label">E-mail do responsável</span>
          <input
            className="field"
            type="email"
            name="email"
            autoComplete="email"
            placeholder="responsavel@barraca.com"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            required
          />
          <span className="text-[10px] leading-4 text-ink-3">
            É para este e-mail que a senha temporária vai.
          </span>
        </label>

        {state.error ? (
          <p
            role="alert"
            className="border border-ink bg-paper px-3 py-2 text-[11px] leading-5"
          >
            {state.error}
          </p>
        ) : null}

        <button type="submit" className="btn-primary" disabled={pending}>
          {pending
            ? "Gerando acesso…"
            : mode === "new"
              ? "Criar barraca e enviar acesso"
              : selected?.status === "Temporária"
                ? "Reenviar senha temporária"
                : "Enviar senha temporária"}
        </button>
      </form>

      {state.result ? (
        <div className="mx-5 mb-5 border border-ink bg-paper px-4 py-4">
          <p className="mono-label">Senha temporária gerada</p>
          <p className="mt-1 text-[12px] font-medium">{state.result.stallName}</p>
          <p className="font-mono text-2xl font-semibold tracking-[0.18em]">
            {state.result.password}
          </p>
          <p className="mt-1 text-[10px] leading-4 text-ink-3">
            {state.result.email}
          </p>
          <p className="mt-1 text-[10px] leading-4 text-ink-2">
            {state.result.emailSent
              ? "E-mail enviado para o responsável."
              : `E-mail não enviado${state.result.emailError ? `: ${state.result.emailError}` : "."}`}
          </p>
          <div className="mt-3">
            <CopyButton value={state.result.password} label="Copiar senha" />
          </div>
        </div>
      ) : null}

      <div className="border-t border-line px-5 py-5">
        <p className="mono-label">Como funciona</p>
        <ol className="mt-3 flex flex-col gap-3">
          {[
            "Você informa a barraca e o e-mail do responsável",
            "Ele recebe uma senha temporária válida até o primeiro acesso",
            "No primeiro acesso, cria a senha definitiva",
          ].map((step, index) => (
            <li key={step} className="flex gap-3 text-[11px] leading-5 text-ink-2">
              <span className="font-mono text-[9px] text-ink-3">
                0{index + 1}
              </span>
              {step}
            </li>
          ))}
        </ol>
      </div>
    </aside>
  );
}
