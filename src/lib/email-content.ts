export type AccessEmailInput = {
  stallName: string;
  email: string;
  link: string;
};

export type AccessEmailContent = {
  subject: string;
  html: string;
  text: string;
};

export function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

/**
 * Cabeçalhos de e-mail não podem conter quebras de linha. O nome da barraca é
 * editável pelo admin, então normalizamos também o texto puro para evitar que
 * um valor dinâmico quebre o assunto ou a leitura da mensagem.
 */
function plainValue(value: string, maxLength = 160): string {
  return value
    .replace(/[\r\n\t]+/g, " ")
    .replace(/\s{2,}/g, " ")
    .trim()
    .slice(0, maxLength);
}

/**
 * E-mail de boas-vindas da liberação de acesso. Segue o visual do template
 * Recovery (cartão branco em fundo cinza, texto em português) e tem um único
 * CTA: o link nativo do Supabase Auth que abre a definição da senha própria.
 * Sensíveis (link/token) nunca são persistidos nem registrados.
 */
export function buildAccessEmail(
  input: AccessEmailInput,
): AccessEmailContent {
  const stallName = plainValue(input.stallName);
  const email = plainValue(input.email);
  const link = input.link;

  const stallHtml = escapeHtml(stallName);
  const emailHtml = escapeHtml(email);
  const linkHtml = escapeHtml(link);

  return {
    subject: "Bem-vindo ao Blipo",
    html: `<!doctype html>
<html lang="pt-BR">
  <body style="margin:0;padding:32px 16px;background:#f3f3f1;font-family:Inter,Helvetica,Arial,sans-serif;color:#0b0b0b;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;margin:0 auto;background:#ffffff;border:1px solid #e2e2de;">
      <tr>
        <td style="padding:32px;">
          <p style="margin:0 0 24px;font-size:11px;letter-spacing:.14em;text-transform:uppercase;color:#6e6e6b;">Blipo · Festival Sabor &amp; Rua</p>
          <h1 style="margin:0 0 12px;font-size:28px;line-height:1.2;font-weight:600;">Bem-vindo ao Blipo</h1>
          <p style="margin:0 0 24px;font-size:14px;line-height:1.6;color:#6e6e6b;">
            A organização liberou o painel da <strong style="color:#0b0b0b;font-weight:600;">${stallHtml}</strong>.
            Use o botão abaixo para definir sua senha e entrar pela primeira vez.
          </p>
          <p style="margin:0 0 6px;font-size:10px;letter-spacing:.12em;text-transform:uppercase;color:#a0a09c;">E-mail de login</p>
          <p style="margin:0 0 28px;font-size:15px;line-height:1.5;font-weight:600;">${emailHtml}</p>
          <a href="${linkHtml}"
             style="display:inline-block;background:#0b0b0b;color:#ffffff;text-decoration:none;font-size:13px;font-weight:500;padding:14px 22px;">
            Entrar no Blipo
          </a>
          <p style="margin:28px 0 0;font-size:11px;line-height:1.6;color:#a0a09c;">
            O link é pessoal e expira. Se você não esperava este e-mail, avise a organização do festival.
          </p>
        </td>
      </tr>
    </table>
  </body>
</html>`,
    text: `Blipo · Festival Sabor & Rua

Bem-vindo ao Blipo

A organização liberou o painel da ${stallName}. Use o link abaixo para definir sua senha e entrar pela primeira vez.

E-mail de login: ${email}

Entrar no Blipo: ${link}

O link é pessoal e expira. Se você não esperava este e-mail, avise a organização do festival.`,
  };
}
