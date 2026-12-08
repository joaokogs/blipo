import type { AccessEmailContent } from "./email-content";

/**
 * Contrato mínimo do transporter do Nodemailer. Mantém o envio testável sem
 * abrir conexão real com o Gmail e sem carregar credenciais.
 */
export type EmailTransport = {
  sendMail(payload: {
    from: string;
    to: string;
    subject: string;
    html: string;
    text: string;
  }): Promise<SendMailInfo>;
};

export type SendMailInfo = {
  accepted?: unknown[] | null;
  rejected?: unknown[] | null;
};

export type AccessEmailResult =
  | { ok: true }
  | { ok: false; code: string; message: string };

function normalizeAddress(value: unknown): string {
  if (typeof value === "string") {
    return value.trim().toLowerCase();
  }

  if (value && typeof value === "object" && "address" in value) {
    const address = (value as { address?: unknown }).address;

    return typeof address === "string" ? address.trim().toLowerCase() : "";
  }

  return "";
}

export function describeSmtpError(error: unknown): {
  code: string;
  message: string;
} {
  const rawCode =
    error && typeof error === "object" && "code" in error
      ? (error as { code?: unknown }).code
      : undefined;
  const code = typeof rawCode === "string" && rawCode ? rawCode : "EUNKNOWN";

  switch (code) {
    case "EAUTH":
      return {
        code,
        message:
          "O Gmail recusou a autenticação. Confira SMTP_USER e SMTP_APP_PASSWORD no servidor.",
      };
    case "ECONNECTION":
    case "ETIMEDOUT":
    case "ESOCKET":
      return {
        code,
        message:
          "Não foi possível conectar ao Gmail em tempo hábil. Tente novamente.",
      };
    case "EENVELOPE":
      return {
        code,
        message: "O Gmail recusou o endereço de destino.",
      };
    case "EMESSAGE":
      return {
        code,
        message: "O Gmail recusou a mensagem de acesso.",
      };
    default:
      return {
        code,
        message: "O envio pelo Gmail falhou. Tente novamente.",
      };
  }
}

/**
 * Envia a mensagem e só considera sucesso quando o servidor SMTP confirma o
 * destinatário em `accepted`. O link de acesso nunca entra em log nem no
 * resultado desta função.
 */
export async function sendAccessEmailWithTransport(input: {
  transport: EmailTransport;
  from: string;
  to: string;
  content: AccessEmailContent;
}): Promise<AccessEmailResult> {
  const recipient = input.to.trim().toLowerCase();

  try {
    const info = await input.transport.sendMail({
      from: input.from,
      to: input.to,
      subject: input.content.subject,
      html: input.content.html,
      text: input.content.text,
    });

    const accepted = (info.accepted ?? []).map(normalizeAddress);
    const rejected = (info.rejected ?? []).map(normalizeAddress);

    if (rejected.includes(recipient) || !accepted.includes(recipient)) {
      return {
        ok: false,
        code: "EENVELOPE",
        message: "O Gmail não confirmou o destinatário. Tente novamente.",
      };
    }

    return { ok: true };
  } catch (error) {
    return { ok: false, ...describeSmtpError(error) };
  }
}
