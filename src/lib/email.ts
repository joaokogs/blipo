import "server-only";

import nodemailer from "nodemailer";

import { buildAccessEmail } from "./email-content";
import {
  sendAccessEmailWithTransport,
  type AccessEmailResult,
} from "./email-delivery";
import { smtpAppPassword, smtpUser } from "./env";

export type SendAccessEmailInput = {
  to: string;
  stallName: string;
  link: string;
};

export type SendAccessEmailResult = AccessEmailResult;

const GMAIL_HOST = "smtp.gmail.com";
const GMAIL_PORT = 587;
const CONNECTION_TIMEOUT_MS = 10_000;
const GREETING_TIMEOUT_MS = 8_000;
const SOCKET_TIMEOUT_MS = 15_000;

function createGmailTransport(user: string, password: string) {
  return nodemailer.createTransport({
    host: GMAIL_HOST,
    port: GMAIL_PORT,
    // STARTTLS obrigatório: a conexão começa em claro e precisa subir para TLS
    // antes de autenticar. Nunca use a porta 465 aqui sem mudar para secure.
    secure: false,
    requireTLS: true,
    auth: {
      user,
      pass: password,
    },
    tls: {
      minVersion: "TLSv1.2",
    },
    connectionTimeout: CONNECTION_TIMEOUT_MS,
    greetingTimeout: GREETING_TIMEOUT_MS,
    socketTimeout: SOCKET_TIMEOUT_MS,
    // Nunca logar tráfego SMTP: o corpo contém o link de acesso.
    debug: false,
    logger: false,
  });
}

/**
 * Envia o e-mail "Bem-vindo ao Blipo" com o link nativo do Supabase Auth pelo
 * SMTP do Gmail configurado no próprio app. Retorna falha estruturada para a
 * UI sem nunca expor link, token ou credenciais. O fluxo de recuperação do
 * Supabase (Esqueci minha senha) continua separado.
 */
export async function sendAccessEmail(
  input: SendAccessEmailInput,
): Promise<SendAccessEmailResult> {
  const user = smtpUser();
  const password = smtpAppPassword();

  if (!user || !password) {
    console.error(
      "[blipo] envio de link de acesso sem SMTP configurado (SMTP_USER/SMTP_APP_PASSWORD)",
    );

    return {
      ok: false,
      code: "ENOTCONFIGURED",
      message:
        "O envio de e-mail não está configurado no servidor. Defina SMTP_USER e SMTP_APP_PASSWORD.",
    };
  }

  const content = buildAccessEmail({
    stallName: input.stallName,
    email: input.to,
    link: input.link,
  });

  const transport = createGmailTransport(user, password);

  try {
    const result = await sendAccessEmailWithTransport({
      transport,
      from: `Blipo <${user}>`,
      to: input.to,
      content,
    });

    if (!result.ok) {
      console.error("[blipo] falha ao enviar e-mail de acesso", {
        code: result.code,
      });
    }

    return result;
  } finally {
    try {
      transport.close();
    } catch (error) {
      console.error(
        "[blipo] falha ao encerrar transporte SMTP",
        error instanceof Error ? error.name : "erro desconhecido",
      );
    }
  }
}
