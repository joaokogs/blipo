"use client";

import { useActionState, useEffect, useState } from "react";

import { resendAccess, toggleStallAccess } from "@/app/actions/access";
import type {
  AccessActionState,
  AccessGrant,
  AccessRow,
} from "@/lib/action-types";
import { formatDateTime } from "@/lib/format";

import { GrantDialog } from "./grant-dialog";

const initialState: AccessActionState = {};

function PasswordPill({ status }: { status: AccessRow["status"] }) {
  const styles: Record<AccessRow["status"], string> = {
    Definida: "bg-ink text-paper",
    Temporária: "border border-ink text-ink",
    "Sem acesso": "border border-dashed border-line text-ink-3",
  };

  return (
    <span
      className={`inline-flex whitespace-nowrap px-2 py-1 font-mono text-[9px] tracking-[0.1em] uppercase ${styles[status]}`}
    >
      {status}
    </span>
  );
}

function AccessPill({ enabled }: { enabled: boolean }) {
  return (
    <span className="inline-flex items-center gap-2 whitespace-nowrap text-[11px]">
      <span
        className={
          enabled
            ? "size-1.5 rounded-full bg-ink"
            : "size-1.5 rounded-full border border-ink-3"
        }
      />
      {enabled ? "Ativa" : "Desabilitada"}
    </span>
  );
}

function ResendButton({
  row,
  onGrant,
}: {
  row: AccessRow;
  onGrant: (grant: AccessGrant) => void;
}) {
  const [state, formAction, pending] = useActionState(resendAccess, initialState);

  useEffect(() => {
    if (state.result) {
      onGrant(state.result);
    }
  }, [state.result, onGrant]);

  return (
    <form action={formAction} className="flex flex-col items-end gap-1">
      <input type="hidden" name="stallId" value={row.stallId} />
      <input type="hidden" name="email" value={row.email ?? ""} />
      <button type="submit" className="btn-ghost" disabled={pending}>
        {pending ? "Enviando…" : row.email ? "Reenviar" : "Enviar"}
      </button>
      {state.error ? (
        <span className="max-w-[160px] text-right text-[9px] leading-3 text-ink-2">
          {state.error}
        </span>
      ) : null}
    </form>
  );
}

export function AccessTable({ rows }: { rows: AccessRow[] }) {
  const [grant, setGrant] = useState<AccessGrant | null>(null);

  return (
    <>
      <div className="overflow-x-auto border border-line">
        <table className="w-full min-w-[920px] border-collapse text-left">
          <thead className="bg-surface-2">
            <tr>
              {[
                "Barraca",
                "Responsável",
                "Último acesso",
                "Senha",
                "Acesso",
                "Ação",
              ].map((label) => (
                <th
                  key={label}
                  className="mono-label px-4 py-3 font-normal whitespace-nowrap"
                >
                  {label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr>
                <td
                  colSpan={6}
                  className="px-4 py-10 text-center text-[12px] text-ink-3"
                >
                  Nenhuma barraca neste filtro.
                </td>
              </tr>
            ) : null}

            {rows.map((row, index) => (
              <tr
                key={row.stallId}
                className="border-t border-line align-middle hover:bg-surface"
              >
                <td className="px-4 py-3.5">
                  <div className="flex items-baseline gap-3">
                    <span className="font-mono text-[9px] text-ink-3">
                      {String(index + 1).padStart(2, "0")}
                    </span>
                    <div>
                      <p className="text-[13px] font-medium whitespace-nowrap">
                        {row.stallName}
                      </p>
                      <p className="text-[10px] text-ink-3">
                        {row.category ?? "—"}
                      </p>
                    </div>
                  </div>
                </td>

                <td className="px-4 py-3.5">
                  <p className="max-w-[220px] truncate text-[11px]">
                    {row.email ?? "sem e-mail"}
                  </p>
                  <p className="text-[9px] text-ink-3">
                    {row.lastSentAt
                      ? `enviado ${formatDateTime(row.lastSentAt)}`
                      : "nunca enviado"}
                  </p>
                </td>

                <td className="px-4 py-3.5 text-[11px] whitespace-nowrap text-ink-2">
                  {formatDateTime(row.lastAccessAt)}
                </td>

                <td className="px-4 py-3.5">
                  <PasswordPill status={row.status} />
                </td>

                <td className="px-4 py-3.5">
                  <AccessPill enabled={row.enabled} />
                </td>

                <td className="px-4 py-3.5">
                  <div className="flex items-center justify-end gap-2">
                    {row.email && row.status !== "Definida" ? (
                      <ResendButton row={row} onGrant={setGrant} />
                    ) : null}
                    <form action={toggleStallAccess}>
                      <input type="hidden" name="stallId" value={row.stallId} />
                      <input
                        type="hidden"
                        name="enabled"
                        value={row.enabled ? "false" : "true"}
                      />
                      <button type="submit" className="btn-ghost">
                        {row.enabled ? "Desabilitar" : "Habilitar"}
                      </button>
                    </form>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {grant ? (
        <GrantDialog grant={grant} onClose={() => setGrant(null)} />
      ) : null}
    </>
  );
}
