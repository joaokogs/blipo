"use client";

import { useActionState } from "react";

import { reissueAccess } from "@/app/actions/access";
import type { AccessActionState } from "@/lib/action-types";

const initialState: AccessActionState = {};

export function ReissueAccessButton({
  stallId,
  label = "Reenviar link",
  buttonClassName = "btn-ghost",
  align = "end",
}: {
  stallId: string;
  label?: string;
  buttonClassName?: string;
  align?: "start" | "end";
}) {
  const [state, formAction, pending] = useActionState(reissueAccess, initialState);
  const isEnd = align === "end";
  const feedbackClass = `max-w-[220px] text-[9px] leading-3 text-ink-2 ${
    isEnd ? "text-right" : "text-left"
  }`;

  return (
    <form
      action={formAction}
      className={
        isEnd
          ? "flex flex-col items-end gap-1"
          : "flex flex-col items-start gap-2"
      }
    >
      <input type="hidden" name="stallId" value={stallId} />
      <button type="submit" className={buttonClassName} disabled={pending}>
        {pending ? "Enviando…" : label}
      </button>
      {state.error ? (
        <span role="alert" className={feedbackClass}>
          {state.error}
        </span>
      ) : null}
      {state.result?.kind === "unchanged" ? (
        <span className={feedbackClass}>A senha definitiva já foi definida.</span>
      ) : null}
      {state.result?.kind === "access_link" ? (
        <span className={feedbackClass}>
          {state.result.delivery.status === "sent"
            ? "Novo link enviado por e-mail."
            : "O link não pôde ser enviado. Tente novamente."}
        </span>
      ) : null}
    </form>
  );
}
