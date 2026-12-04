# Blipo

Painel de acesso das barracas do festival. Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS 4, Supabase Auth + Postgres e Drizzle ORM.

## Como rodar

```bash
npm install
cp .env.local.example .env   # preencha as variáveis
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
| `RESEND_API_KEY` | Envio da senha temporária por e-mail |
| `EMAIL_FROM` | Remetente verificado no Resend |
| `NEXT_PUBLIC_APP_URL` | URL pública usada nos e-mails |

Sem `RESEND_API_KEY`, a senha temporária aparece uma única vez no painel do admin e é registrada no console em desenvolvimento.

## Banco e migrations

O schema vive em `src/db/schema.ts`; o Drizzle Kit é a única fonte de migrations.

```bash
npm run db:generate   # gera SQL em drizzle/
npm run db:migrate    # aplica no Supabase via DIRECT_URL
npm run db:push       # alternativa: aplica o schema direto (dev)
npm run db:seed       # admin master + barracas de exemplo
```

Não use `supabase db push` para as tabelas do app — evita drift.

## Fluxo de acesso

1. Admin master informa a barraca e o e-mail do responsável.
2. O servidor gera uma senha temporária de 8 caracteres e cria/atualiza o usuário no Supabase Auth via `service_role`. Ela vale até ser usada ou substituída por um novo envio.
3. O perfil em `profiles` recebe `must_change_password = true` e `temp_expires_at`.
4. No login, o usuário com senha temporária cai em `/primeiro-acesso`, define a senha definitiva e só então acessa `/painel`.
5. Definir a senha limpa o flag, encerra as outras sessões e registra o evento.
6. Desabilitar a barraca bloqueia o painel e novos pedidos na hora (ban no Auth + checagem em toda requisição), sem apagar histórico.

### Credenciais de seed

- Admin master: `marina@saborerua.com` / `blipo1234`
- Barracas com senha definida: `blipo1234`
- Temporárias: `DOCE24HR` (Doce Fino), `MAR24HRS` (Paella do Mar), `PAO24HRS` (Pão & Vinho)

## Rotas

| Rota | Descrição |
| --- | --- |
| `/` | Landing |
| `/comprar` | Cardápio público das barracas do festival |
| `/comprar/[stallId]` | Cardápio e sacola de uma barraca |
| `/comprar/pedido/[id]` | Acompanhamento privado do pedido pelo link |
| `/login` | Login de barraca e organização |
| `/primeiro-acesso` | Troca obrigatória da senha temporária |
| `/painel` | Painel da barraca (requer senha definitiva) |
| `/painel/pedidos` | Fila e histórico; marcar pronto e confirmar retirada |
| `/painel/cardapio` | CRUD do cardápio e disponibilidade |
| `/admin/acessos` | Admin master: liberar, reenviar, habilitar/desabilitar |

## Pedidos e cardápio

- `menu_items`, `orders` e `order_items` guardam o cardápio e a operação da barraca.
- Pedidos do cardápio público entram como `received` e usam `payment_method = 'pay_at_pickup'`; o pagamento acontece na retirada, no balcão.
- A fila mostra pedidos `received`/`preparing`/`ready`; “Pronto” grava `ready_at` e “Entregar” grava `picked_up_at`.
- Os KPIs, as vendas por hora e os mais vendidos são calculados dos pedidos do dia.
- O seed cria o cardápio das barracas e cerca de 32 pedidos de exemplo para a Fumaça & Cia.

## Segurança

- `SUPABASE_SERVICE_ROLE_KEY` nunca chega ao cliente; todo acesso a dados é server-side.
- RLS ligada e `anon`/`authenticated` sem acesso às tabelas.
- O proxy (`src/proxy.ts`) apenas renova a sessão do Supabase; autorização é feita nos layouts/páginas e revalidada nas server actions.
- A senha temporária é mostrada uma única vez e nunca é armazenada em claro.
