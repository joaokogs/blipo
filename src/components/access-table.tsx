"use client";

import { toggleStallAccess } from "@/app/actions/access";
import type { AccessRow } from "@/lib/action-types";
import { formatDateTime } from "@/lib/format";

import { ReissueAccessButton } from "./reissue-access-button";

function PasswordPill({ status }: { status: AccessRow["status"] }) {
  const styles: Record<AccessRow["status"], string> = {
    Definida: "bg-ink text-paper",
    Pendente: "border border-ink text-ink",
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

export function AccessTable({ rows }: { rows: AccessRow[] }) {
  return (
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
                    ? `link enviado por e-mail ${formatDateTime(row.lastSentAt)}`
                    : row.status === "Pendente"
                      ? "primeiro acesso pendente"
                      : row.status === "Definida"
                        ? "senha definitiva definida"
                        : "acesso ainda não liberado"}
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
                  {row.email && row.enabled && row.status === "Pendente" ? (
                    <ReissueAccessButton stallId={row.stallId} />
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
  );
}
