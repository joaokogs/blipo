import "server-only";

import { Resend } from "resend";

type SendTempPasswordInput = {
  to: string;
  stallName: string;
  password: string;
};

type SendResult = {
  sent: boolean;
  error?: string;
};

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function buildHtml(input: SendTempPasswordInput): string {
  const stall = escapeHtml(input.stallName);
  const password = escapeHtml(input.password);

  return `<!doctype html>
<html lang="pt-BR">
  <body style="margin:0;padding:32px 16px;background:#f3f3f1;font-family:Inter,Helvetica,Arial,sans-serif;color:#0b0b0b;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;margin:0 auto;background:#ffffff;border:1px solid #e2e2de;">
      <tr>
        <td style="padding:32px;">
          <p style="margin:0 0 24px;font-size:11px;letter-spacing:.14em;text-transform:uppercase;color:#6e6e6b;">Blipo · Festival Sabor &amp; Rua</p>
          <h1 style="margin:0 0 12px;font-size:28px;line-height:1.2;font-weight:600;">Acesso da ${stall}</h1>
          <p style="margin:0 0 28px;font-size:14px;line-height:1.6;color:#6e6e6b;">
            A organização liberou o painel da sua barraca. Use a senha temporária abaixo
            para entrar. No primeiro acesso o sistema vai pedir a criação de uma senha definitiva.
          </p>
          <p style="margin:0 0 8px;font-size:10px;letter-spacing:.12em;text-transform:uppercase;color:#a0a09c;">Senha temporária</p>
          <p style="margin:0 0 8px;font-family:'JetBrains Mono',ui-monospace,SFMono-Regular,monospace;font-size:30px;letter-spacing:.18em;font-weight:600;">${password}</p>
          <p style="margin:0 0 28px;font-size:12px;color:#6e6e6b;">Ela deixa de funcionar assim que você definir a senha definitiva.</p>
          <a href="${escapeHtml(process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000")}/login"
             style="display:inline-block;background:#0b0b0b;color:#ffffff;text-decoration:none;font-size:13px;font-weight:500;padding:14px 22px;">
            Entrar no painel
          </a>
          <p style="margin:28px 0 0;font-size:11px;line-height:1.6;color:#a0a09c;">
            Se você não esperava este e-mail, avise a organização do festival.
            Por segurança, não compartilhe esta senha.
          </p>
        </td>
      </tr>
    </table>
  </body>
</html>`;
}

export async function sendTempPasswordEmail(
  input: SendTempPasswordInput,
): Promise<SendResult> {
  const apiKey = process.env.RESEND_API_KEY;

  if (!apiKey) {
    if (process.env.NODE_ENV !== "production") {
      console.log(
        `[blipo] RESEND_API_KEY ausente. Senha temporária de ${input.to}: ${input.password}`,
      );
    }

    return { sent: false, error: "Provedor de e-mail não configurado." };
  }

  const resend = new Resend(apiKey);
  const from = process.env.EMAIL_FROM ?? "Blipo <onboarding@resend.dev>";

  const { error } = await resend.emails.send({
    from,
    to: input.to,
    subject: `Acesso ao painel · ${input.stallName}`,
    html: buildHtml(input),
    text: `Acesso da ${input.stallName}\n\nSenha temporária: ${input.password}\nEla deixa de funcionar assim que você definir a senha definitiva.\n\nEntre em ${process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000"}/login e defina sua senha definitiva no primeiro acesso.`,
  });

  if (error) {
    return { sent: false, error: error.message };
  }

  return { sent: true };
}
