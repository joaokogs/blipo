# Blipo

Painel de acesso das barracas do festival. Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS 4, Supabase Auth + Postgres e Drizzle ORM.

## Como rodar

```bash
npm install
cp .env.exemplo .env   # preencha as variáveis
npm run db:migrate
npm run db:seed
npm run dev
```

Abra http://localhost:3000.

## Variáveis

| Variável | Uso |
| --- | --- |
| `DATABASE_URL` | Pooler de transação do Supabase (porta `6543`), usado pelo app |
| `DIRECT_URL` | Session pooler (`5432`) ou conexão direta. Opcional: o projeto deriva de `DATABASE_URL` trocando `6543` por `5432` |
| `NEXT_PUBLIC_SUPABASE_URL` | URL do projeto |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Chave pública (pode ir ao cliente). Também aceita o nome antigo `NEXT_PUBLIC_SUPABASE_ANON_KEY` |
| `SUPABASE_SECRET_KEY` | Chave secreta — **somente no servidor**. Também aceita `SUPABASE_SERVICE_ROLE_KEY` |
| `NEXT_PUBLIC_APP_URL` | URL pública do app, usada no callback fixo `/auth/confirm` dos links de acesso e de redefinição. Opcional: o padrão é `http://localhost:3000` |
| `SMTP_USER` | E-mail completo autenticado no Gmail. **Somente no servidor**; também é o remetente `Blipo <SMTP_USER>` do e-mail de boas-vindas |
| `SMTP_APP_PASSWORD` | Senha de app do Google (não a senha da conta). **Somente no servidor** |

A liberação de acesso não gera senha. O app cria/garante a conta no Supabase Auth, gera um link nativo com `admin.generateLink` e envia o e-mail **“Bem-vindo ao Blipo”** pelo SMTP do próprio app (Gmail via Nodemailer). O admin nunca vê link, token ou senha: a pessoa define a própria senha pelo link antes de entrar no painel. O formulário **Esqueci minha senha** usa outro caminho: o Supabase envia o template Recovery pelo SMTP configurado no dashboard. As variáveis antigas `RESEND_API_KEY` e `EMAIL_FROM` não são mais usadas e podem ser removidas do `.env`.

## Liberação de acesso (link de definição de senha)

1. O admin informa a barraca e o e-mail do responsável em `/admin/acessos`.
2. Em uma transação com lock da barraca (e da barraca de origem em transferências), o servidor valida o e-mail, o vínculo existente e as regras de transferência.
3. Só depois das validações, o servidor garante a conta no Supabase Auth **sem definir senha**:
   - conta nova: `admin.createUser({ email, email_confirm: false, app_metadata: { blipo_stall_id } })`;
   - conta pendente: `admin.updateUserById(...)` apenas com vínculo e desbloqueio, preservando a senha existente;
   - conta transferida: a mesma conta é mantida, com uma credencial aleatória interna (nunca exibida) para invalidar a senha anterior da barraca de origem.
4. O perfil fica com `must_change_password = true` e, ainda dentro da transação (depois de persistir o perfil), o app gera o link com `admin.generateLink`:
   - `type: "invite"` quando a conta pré-criada ainda não confirmou o e-mail;
   - `type: "recovery"` quando o GoTrue recusa o convite porque a conta já é confirmada.
5. Depois do commit, o app envia o e-mail “Bem-vindo ao Blipo” com um único CTA **Entrar no Blipo** apontando para `${NEXT_PUBLIC_APP_URL}/auth/confirm?token_hash=…&type=invite|recovery`. Link e token não são gravados nem devolvidos ao navegador do admin.
6. `type=invite` abre `/primeiro-acesso` com sessão normal; `type=recovery` grava a sessão temporária isolada e abre `/redefinir-senha`. Nos dois caminhos a pessoa define a senha própria antes de acessar o painel.
7. Se o envio por e-mail falhar, o link continua válido e o perfil segue pendente; o admin pode usar **Reenviar link**. Se a geração do link falhar, o perfil também fica pendente (sem derrubar a operação) e o mesmo botão permite tentar novamente, sem expor o caso.

O botão **Reenviar link** na lista de pendentes emite um novo link para a conta pendente e dispara o e-mail. Se a mesma conta já tem senha definitiva, ela é preservada; para trocar o responsável, o admin informa outro e-mail. Um estado sem alteração não dispara e-mail. Contas legadas pendentes que ainda têm senha continuam funcionando até a pessoa definir a própria senha pelo link ou ser transferida.

### Envio pelo Gmail (SMTP direto no app)

O envio usa `nodemailer` no servidor, sem Resend:

- host `smtp.gmail.com`, porta `587`, `secure: false` e `requireTLS: true` (STARTTLS obrigatório);
- autenticação com `SMTP_USER` + `SMTP_APP_PASSWORD` (senha de app do Google);
- remetente `Blipo <SMTP_USER>`, no próprio e-mail autenticado;
- timeouts limitados (conexão 10s, saudação 8s, socket 15s);
- assunto `Bem-vindo ao Blipo`, cartão branco em fundo cinza no estilo do template Recovery, e-mail de login e **um único CTA** `Entrar no Blipo` com o link do Supabase Auth;
- o e-mail não contém senha temporária, bloco de senha nem atalho de cópia;
- o envio só acontece depois de o Supabase Auth e o perfil serem confirmados pelo commit da transação. Se o SMTP falhar, o link continua válido, o perfil fica pendente e o admin pode reenviar;
- link, token e credenciais nunca vão para banco, arquivo ou log. O `kind` legado `temp_password_sent` só é registrado quando o Gmail confirma o destinatário em `accepted`; isso também atualiza o último envio na lista. Eventos anteriores são preservados.

O Gmail tem limite diário e não é recomendado como provedor definitivo de produção; para volume maior, troque o transporte mantendo o mesmo contrato `sendAccessEmail`.

Teste offline do conteúdo, do CTA e da confirmação de entrega, sem abrir SMTP real: `npm run verify:email` (usa transporte mock).

Se o e-mail estiver vinculado a uma barraca desabilitada, o administrador pode transferir o acesso para outra barraca que ainda não tenha responsável. A barraca de origem continua desabilitada e mantém seu histórico. A mesma conta Auth é preservada, mas recebe uma credencial aleatória interna (nunca exibida) para invalidar a senha anterior e um novo link para o dono definir a própria senha. E-mails da organização ou de barracas ativas não podem ser transferidos. Contas Auth sem perfil só são reaproveitadas se tiverem o marcador `blipo_stall_id` da barraca de destino.

Nenhum link, token ou senha é persistido em banco, arquivo ou evento de auditoria. O kind legado `temp_password_sent` é gravado apenas depois de o SMTP confirmar o destinatário, sem segredo; o histórico anterior em `access_events` permanece.

## Esqueci minha senha (redefinição por link)

1. Em `/login`, o link **Esqueci minha senha** abre `/esqueci-senha`.
2. A pessoa informa o e-mail. A resposta é sempre a mesma, exista ou não a conta, para não revelar quem tem acesso ao Blipo.
3. O servidor só pede o e-mail ao Supabase quando existe perfil Blipo e o acesso está liberado (`admin` ou barraca habilitada). O pedido usa um cliente isolado, sem cookies e sem sessão persistida (`persistSession: false`, `flowType: implicit`), e `redirectTo` fixo em `NEXT_PUBLIC_APP_URL/auth/confirm`.
4. O template **Recovery** do Supabase (já configurado no Gmail) aponta para `/auth/confirm?token_hash=…&type=recovery`.
5. O callback separa `type=recovery` do convite legado: valida o `token_hash` e grava uma sessão temporária em cookie próprio (`blipo-recovery`), `HttpOnly`, com path `/redefinir-senha` e validade curta de 30 minutos. A sessão normal do Blipo não é substituída.
6. `/redefinir-senha` valida a sessão temporária com `getUser` e o perfil (admin ou barraca habilitada). A página e a Server Action repetem essa validação; `must_change_password` não bloqueia uma conta já definitiva.
7. Ao salvar, a action usa `updateUser({ password })` na sessão de recuperação, marca `must_change_password = false` (liberando também um primeiro acesso pendente), grava `password_changed` em `access_events` e encerra as outras sessões.
8. A sessão temporária é apagada e a pessoa volta a `/login?senha=alterada`, com confirmação. O link nunca autentica o painel. Se a barraca já era definitiva, a senha é trocada normalmente e o histórico é preservado.

E-mail, token e senha não são gravados em log. O link vencido ou já usado mostra uma mensagem clara em `/redefinir-senha` com atalho para pedir outro. O envio real depende do SMTP/template configurados no Supabase; o repositório não altera o projeto remoto nem dispara e-mails em testes.

### Links antigos e templates de e-mail (Supabase Auth)

O e-mail “Bem-vindo ao Blipo” da liberação é montado e enviado pelo SMTP do Gmail configurado no próprio app; ele não usa template remoto do Supabase. O template **Recovery** continua sendo usado pelo formulário **Esqueci minha senha** via `resetPasswordForEmail`, com envio pelo SMTP do Supabase. A rota `/auth/confirm` continua ativa para validar links de convite (`type=invite`, inclusive links antigos, redirecionando para `/primeiro-acesso`) e links de recuperação (`type=recovery`, redirecionando para `/redefinir-senha` com sessão temporária isolada).

Estas alterações são manuais no dashboard; o repositório não altera o projeto remoto.

- **Site URL** (`Authentication > URL Configuration`): use a URL pública do app, por exemplo `https://blipo.exemplo.com` (ou `http://localhost:3000` em desenvolvimento).
- **Redirect URLs**: adicione a URL exata do callback, sem curinga. Ela precisa ser igual a `${NEXT_PUBLIC_APP_URL}/auth/confirm`:
  - `https://blipo.exemplo.com/auth/confirm`
  - `http://localhost:3000/auth/confirm` (desenvolvimento)
- **Provider Email**: mantenha a confirmação de e-mail ativada (padrão do Supabase).
- **Custom SMTP** (`Authentication > Emails > SMTP Settings`): configure o nome do remetente como `Blipo` e use um endereço autorizado pelo seu provedor, por exemplo `acesso@seu-dominio.com`. O serviço padrão do Supabase usa o remetente do Supabase, só entrega para membros do projeto e tem limite baixo.
  - Exemplo opcional com Gmail: host `smtp.gmail.com`, porta `465` (SSL) ou `587` (STARTTLS), usuário com o e-mail completo, senha de app do Google (não a senha da conta), remetente igual ao e-mail autenticado e nome do remetente. O Gmail tem limites diários e não é recomendado como provedor definitivo de produção; prefira um provedor transacional.
- **Templates Invite e Recovery** (`Authentication > Emails`): o app não dispara mais o template Invite — ele envia o próprio e-mail de boas-vindas. Mantenha o Invite apenas se ainda houver links antigos ou convites manuais. O template Recovery continua obrigatório para **Esqueci minha senha**. `{{ .Email }}` exibe o endereço que o responsável usará para entrar após definir a senha.
  - **Invite user (legado/opcional)** — assunto: `Seu acesso ao Blipo foi liberado`
    ```html
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#f3f3f1;color:#0b0b0b;font-family:Arial,sans-serif;">
      <tr><td align="center" style="padding:32px 16px;">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:520px;background:#fff;border:1px solid #e2e2de;text-align:left;">
          <tr><td style="padding:28px;">
            <p style="margin:0 0 20px;font-size:14px;font-weight:bold;letter-spacing:2px;">BLIPO</p>
            <h1 style="margin:0 0 16px;font-size:26px;line-height:1.2;">Seu acesso foi liberado</h1>
            <p style="margin:0 0 18px;font-size:15px;line-height:1.6;">A organização convidou você para o painel da sua barraca. Defina sua senha para entrar pela primeira vez.</p>
            <p style="margin:0 0 24px;font-size:15px;line-height:1.6;"><strong>E-mail de login:</strong> {{ .Email }}</p>
            <p style="margin:0 0 24px;">
              <a href="{{ .RedirectTo }}?token_hash={{ .TokenHash }}&amp;type=invite" style="display:inline-block;background:#0b0b0b;color:#fff;padding:13px 22px;font-size:15px;font-weight:bold;text-decoration:none;">Definir minha senha</a>
            </p>
            <p style="margin:0;color:#555;font-size:13px;line-height:1.5;">O link expira. Se precisar de outro, fale com a organização. Se não esperava este convite, ignore este e-mail.</p>
          </td></tr>
        </table>
      </td></tr>
    </table>
    ```
  - **Reset password** — assunto: `Novo link para definir sua senha no Blipo`
    ```html
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#f3f3f1;color:#0b0b0b;font-family:Arial,sans-serif;">
      <tr><td align="center" style="padding:32px 16px;">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:520px;background:#fff;border:1px solid #e2e2de;text-align:left;">
          <tr><td style="padding:28px;">
            <p style="margin:0 0 20px;font-size:14px;font-weight:bold;letter-spacing:2px;">BLIPO</p>
            <h1 style="margin:0 0 16px;font-size:26px;line-height:1.2;">Defina sua senha do Blipo</h1>
            <p style="margin:0 0 18px;font-size:15px;line-height:1.6;">Use este novo link para definir sua senha e entrar no painel da sua barraca.</p>
            <p style="margin:0 0 24px;font-size:15px;line-height:1.6;"><strong>E-mail de login:</strong> {{ .Email }}</p>
            <p style="margin:0 0 24px;">
              <a href="{{ .RedirectTo }}?token_hash={{ .TokenHash }}&amp;type=recovery" style="display:inline-block;background:#0b0b0b;color:#fff;padding:13px 22px;font-size:15px;font-weight:bold;text-decoration:none;">Definir minha senha</a>
            </p>
            <p style="margin:0;color:#555;font-size:13px;line-height:1.5;">O link expira. Se você não esperava esta mensagem, ignore este e-mail.</p>
          </td></tr>
        </table>
      </td></tr>
    </table>
    ```
  - Não use `{{ .ConfirmationURL }}` nesses dois templates: o callback espera `token_hash` e `type`. O `type` do template precisa bater com o template (`invite` ou `recovery`).
- **Rate limits** (`Authentication > Rate Limits`): afetam o envio de recuperação de senha e a recuperação manual pelo dashboard. A liberação de acesso feita pelo painel do Blipo usa o SMTP do próprio app (Gmail) e também está sujeita aos limites do Gmail.

## Banco e migrations

O schema vive em `src/db/schema.ts`; o Drizzle Kit é a única fonte de migrations.

```bash
npm run db:generate   # gera SQL em drizzle/
npm run db:migrate    # aplica no Supabase via DIRECT_URL
npm run db:push       # alternativa: aplica o schema direto (dev)
npm run db:seed       # admin master + barracas de exemplo
```

Não use `supabase db push` para as tabelas do app — evita drift.

A liberação reutiliza `profiles.must_change_password`; não há migration nova. O fluxo grava `temp_password_sent` somente após o SMTP aceitar o destinatário (o kind continua no schema e no histórico, sem link, token ou senha).

### Credenciais de seed

- Admin master: `marina@saborerua.com` / `blipo1234`
- Barracas com senha definida: `blipo1234`
- Pendentes legadas de seed (senha temporária antiga, para testar o login legado): `DOCE24HR` (Doce Fino), `MAR24HRS` (Paella do Mar), `PAO24HRS` (Pão & Vinho)

## Rotas

| Rota | Descrição |
| --- | --- |
| `/` | Landing |
| `/comprar` | Cardápio público das barracas do festival |
| `/comprar/[stallId]` | Cardápio e sacola de uma barraca |
| `/comprar/pedido/[id]` | Acompanhamento privado do pedido pelo link |
| `/login` | Login de barraca e organização |
| `/esqueci-senha` | Pedido de link de redefinição com resposta uniforme |
| `/auth/confirm` | Callback de convite e de recuperação (`token_hash`) |
| `/redefinir-senha` | Redefinição com sessão temporária isolada |
| `/primeiro-acesso` | Definição da senha própria após o link de convite |
| `/copiar-senha` | Atalho legado de cópia de senha para e-mails antigos |
| `/painel` | Painel da barraca (requer senha definitiva) |
| `/painel/pedidos` | Fila e histórico; marcar pronto e confirmar retirada |
| `/painel/cardapio` | CRUD do cardápio e disponibilidade |
| `/admin/acessos` | Admin master: enviar/reenviar link de acesso, habilitar/desabilitar |

## Pedidos e cardápio

- `menu_items`, `orders` e `order_items` guardam o cardápio e a operação da barraca.
- Pedidos do cardápio público entram como `received` e usam `payment_method = 'pay_at_pickup'`; o pagamento acontece na retirada, no balcão.
- A fila mostra pedidos `received`/`preparing`/`ready`; “Pronto” grava `ready_at` e “Entregar” grava `picked_up_at`.
- Os KPIs, as vendas por hora e os mais vendidos são calculados dos pedidos do dia.
- O seed cria o cardápio das barracas e cerca de 32 pedidos de exemplo para a Fumaça & Cia.

## Segurança

- `SUPABASE_SECRET_KEY` nunca chega ao cliente; todo acesso a dados é server-side.
- RLS ligada e `anon`/`authenticated` sem acesso às tabelas.
- O proxy (`src/proxy.ts`) apenas renova a sessão do Supabase; autorização é feita nos layouts/páginas e revalidada nas server actions.
- Contas novas são criadas sem senha e o link de definição é gerado com `admin.generateLink`; na transferência, a credencial aleatória interna invalida a senha anterior. Link e token nunca são devolvidos ao navegador do admin, gravados em banco/arquivo nem enviados a logs.
- `SMTP_USER` e `SMTP_APP_PASSWORD` são lidas somente no servidor; o transporte usa STARTTLS obrigatório na porta 587 com timeouts curtos e `debug`/`logger` desligados para não registrar o link. Falha de SMTP mantém o perfil pendente e permite reenviar.
- Contas com primeiro acesso pendente não acessam o painel: `invite` passa por `/primeiro-acesso` e `recovery` por `/redefinir-senha`; as guardas redirecionam até a definição da senha própria.
- O callback aceita apenas `invite`/`recovery` com `token_hash`; qualquer destino vindo da URL é ignorado. `invite` continua indo para `/primeiro-acesso`; `recovery` cria apenas a sessão temporária e vai para `/redefinir-senha`.
- A sessão de recuperação usa cookie `HttpOnly` com nome, path (`/redefinir-senha`) e prazo (30 min) próprios, então não autentica `/painel` nem substitui a sessão normal.
- O pedido de redefinição só envia e-mail para perfis Blipo elegíveis e responde de forma uniforme; e-mail, token e senha não vão para logs.
- Contas legadas com senha temporária (seed) continuam válidas apenas até a definição da senha própria pelo link ou uma transferência.
