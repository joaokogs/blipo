import assert from "node:assert/strict";

import { buildAccessEmail, escapeHtml } from "../src/lib/email-content";
import {
  sendAccessEmailWithTransport,
  type EmailTransport,
} from "../src/lib/email-delivery";
import {
  TEMP_PASSWORD_LINK_TTL_MS,
  createTempPasswordLinkToken,
  readTempPasswordLinkToken,
} from "../src/lib/temp-password-link";

// Segredo determinístico só deste teste offline. Nunca é o segredo real.
process.env.SUPABASE_SECRET_KEY = "offline-test-secret";

function tamper(token: string): string {
  const index = Math.floor(token.length / 2);
  const replacement = token[index] === "A" ? "B" : "A";

  return token.slice(0, index) + replacement + token.slice(index + 1);
}

// O e-mail de liberação atual não embute senha. O atalho /copiar-senha segue
// decodificando tokens antigos já enviados.
function verifyLegacyPasswordLink() {
  const password = 'Ab3!#?<&"\'';
  const now = Date.UTC(2026, 0, 1);
  const token = createTempPasswordLinkToken(password, now);

  assert.equal(TEMP_PASSWORD_LINK_TTL_MS, 24 * 60 * 60 * 1000);
  assert.match(token, /^[A-Za-z0-9_-]+$/);
  assert.equal(token.includes(password), false);
  assert.deepEqual(readTempPasswordLinkToken(token, now), {
    status: "ready",
    password,
  });
  assert.deepEqual(
    readTempPasswordLinkToken(token, now + TEMP_PASSWORD_LINK_TTL_MS),
    { status: "expired" },
  );
  assert.deepEqual(readTempPasswordLinkToken(tamper(token), now), {
    status: "invalid",
  });
  assert.deepEqual(readTempPasswordLinkToken(token.slice(0, -4), now), {
    status: "invalid",
  });

  const previousSecret = process.env.SUPABASE_SECRET_KEY;
  process.env.SUPABASE_SECRET_KEY = "outro-segredo";

  assert.deepEqual(readTempPasswordLinkToken(token, now), { status: "invalid" });

  process.env.SUPABASE_SECRET_KEY = previousSecret;
}

async function main() {
  verifyLegacyPasswordLink();

  const link =
    "http://localhost:3000/auth/confirm?token_hash=abc123&type=invite";
  const content = buildAccessEmail({
    stallName: "Barraca <Teste> & Cia\nResponsável",
    email: "responsavel+teste@example.com",
    link,
  });

  assert.equal(content.subject, "Bem-vindo ao Blipo");
  assert.equal(content.subject.includes("\n"), false);
  assert.ok(content.html.includes("Bem-vindo ao Blipo"));
  assert.ok(content.html.includes("Barraca &lt;Teste&gt; &amp; Cia Responsável"));
  assert.ok(content.html.includes("responsavel+teste@example.com"));
  assert.ok(content.html.includes("Entrar no Blipo"));
  assert.ok(content.html.includes("token_hash=abc123&amp;type=invite"));
  assert.ok(content.html.includes('href="http://localhost:3000/auth/confirm'));

  // CTA único e nenhum vestígio de senha temporária ou atalho de cópia.
  assert.equal(content.html.match(/<a href=/g)?.length, 1);
  assert.equal(/senha temporária/i.test(content.html), false);
  assert.equal(content.html.includes("Copiar senha"), false);
  assert.equal(content.html.includes("copiar-senha"), false);
  assert.equal(content.html.includes('type="password"'), false);
  assert.equal(/senha\s*:/i.test(content.html), false);

  assert.equal(content.text.includes("Bem-vindo ao Blipo"), true);
  assert.ok(content.text.includes("E-mail de login: responsavel+teste@example.com"));
  assert.ok(content.text.includes(link));
  assert.equal(/senha temporária/i.test(content.text), false);
  assert.equal(content.text.includes("Copiar senha"), false);
  assert.equal(content.text.includes("copiar-senha"), false);

  const sent: Parameters<EmailTransport["sendMail"]>[0][] = [];

  const acceptedTransport: EmailTransport = {
    async sendMail(payload) {
      sent.push(payload);

      return {
        accepted: [payload.to],
        rejected: [],
      };
    },
  };

  const accepted = await sendAccessEmailWithTransport({
    transport: acceptedTransport,
    from: "Blipo <acesso@example.com>",
    to: "responsavel+teste@example.com",
    content,
  });

  assert.deepEqual(accepted, { ok: true });
  assert.equal(sent.length, 1);
  assert.equal(sent[0]?.subject, content.subject);
  assert.equal(sent[0]?.text, content.text);

  const rejected = await sendAccessEmailWithTransport({
    transport: {
      async sendMail(payload) {
        return { accepted: [], rejected: [payload.to] };
      },
    },
    from: "Blipo <acesso@example.com>",
    to: "responsavel+teste@example.com",
    content,
  });

  assert.equal(rejected.ok, false);

  const authFailure = await sendAccessEmailWithTransport({
    transport: {
      async sendMail() {
        throw Object.assign(new Error("535 authentication failed"), {
          code: "EAUTH",
        });
      },
    },
    from: "Blipo <acesso@example.com>",
    to: "responsavel+teste@example.com",
    content,
  });

  assert.equal(authFailure.ok, false);
  assert.equal(authFailure.ok ? "" : authFailure.code, "EAUTH");
  assert.equal(
    authFailure.ok ? true : authFailure.message.includes("abc123"),
    false,
  );
  assert.ok(authFailure.ok ? false : authFailure.message.includes("SMTP_USER"));

  // O escape continua sendo usado pelo conteúdo, confirme que segue exportado.
  assert.equal(escapeHtml("<a>"), "&lt;a&gt;");

  console.log(
    "[verify:email] e-mail de boas-vindas com CTA único, entrega mock e atalho legado validados sem SMTP real",
  );
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
