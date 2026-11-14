# Página de revenda + painel · Protein House

- **Página pública por unidade:** `/revenda/<unidade>` (ex.: `/revenda/canoas`). Cada unidade tem o próprio WhatsApp, o próprio nome nos textos e o próprio Pixel do Meta.
- **Página geral:** `/`, que usa o `WHATSAPP_PADRAO`.
- **Painel:** `/admin`
  - Resumo por unidade e por campanha.
  - Lista de interessados com status, anotações e planilha CSV.
  - Unidades e links de anúncio.
  - Acessos: o admin vê tudo, o gerente vê só a própria unidade.

O texto da página fica em `templates/revenda.html`. Estilo e comportamento ficam em `public/styles.css` e `public/script.js`. Preço, pacotes e simulação continuam no `CONFIG`, no topo do `script.js`.

## Colocar no ar (Railway + Vercel)

1. **Railway:** crie um banco **PostgreSQL** (New → Database → PostgreSQL). Na aba *Variables*, copie a `DATABASE_PUBLIC_URL`.
2. **Criar as tabelas e o seu login de admin** (no seu computador, uma vez só):

   ```bash
   npm install
   ```

   ```bash
   DATABASE_URL="<DATABASE_PUBLIC_URL>" ADMIN_EMAIL="voce@email.com" ADMIN_SENHA="uma-senha-forte" npm run db:setup
   ```

   Rodar de novo não apaga nada. Serve também para trocar a senha do admin.
3. **Vercel:** em *Settings → Environment Variables*, cadastre (modelo em `.env.example`):
   - `DATABASE_URL`: a `DATABASE_PUBLIC_URL` do Railway.
   - `AUTH_SECRET`: um texto aleatório longo. Para gerar: `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`
   - `SITE_URL`: o endereço final, sem barra no fim (ex.: `https://parceiros.seudominio.com.br`).
   - `WHATSAPP_PADRAO`: o WhatsApp da página geral.

   Em *Settings → General*, deixe **Framework Preset = Next.js** e faça um novo deploy.
4. **Domínio:** em *Settings → Domains*, adicione o subdomínio e crie no seu DNS o CNAME que a Vercel mostrar.
5. Entre em `SITE_URL/admin`, crie as unidades em **Unidades e links** e os gerentes em **Acessos**.

## Rodar no computador

```bash
docker run -d --name ph-revenda-pg -e POSTGRES_PASSWORD=dev -e POSTGRES_DB=revenda -p 5434:5432 postgres:16-alpine
```

Crie o `.env.local` com `DATABASE_URL=postgres://postgres:dev@localhost:5434/revenda`, mais `AUTH_SECRET` e `SITE_URL=http://localhost:3000`. Depois rode `npm run db:setup` (com `ADMIN_EMAIL`/`ADMIN_SENHA`) e `npm run dev`.
