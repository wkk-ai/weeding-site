# NossoCasamento

Plataforma de sites de casamento para o Brasil — templates, RSVP, lista de presentes com taxa a partir de 1,99%.

## Stack

- **Next.js 16** (App Router) + TypeScript + Tailwind CSS
- **Neon** — Postgres, Neon Auth (login) e Object Storage (fotos), projeto `nosso-casamento`
- **Asaas** — PIX e cartão (split de pagamento)
- **Vercel** + **Cloudflare** — hospedagem e DNS wildcard

## Planos

| Plano | Preço | Taxa lista |
|-------|-------|------------|
| Grátis | R$0 | 3,29% |
| Essencial | R$49 | 2,49% |
| Completo | R$99 | 1,99% |

## Setup local

### 1. Clone e instale

```bash
npm install
cp .env.example .env.local
```

### 2. Configure o Neon

1. Projeto `nosso-casamento` no [Neon](https://console.neon.tech) (região us-east-1), com Auth ligado e o bucket público `wedding-photos`
2. Banco novo: rode `db/schema.sql` uma vez
3. Preencha `DATABASE_URL`, `NEON_AUTH_BASE_URL`, `NEON_AUTH_COOKIE_SECRET` e as variáveis `AWS_*` do storage (veja `.env.example`)
4. Em produção, adicione o domínio do site em Neon Auth > trusted domains

O site só fala com o banco pelo servidor (rotas de API e server actions). O navegador nunca recebe a senha do banco nem a chave do storage.

### 3. Configure Asaas (opcional para dev)

1. Conta em [asaas.com](https://www.asaas.com) — use sandbox
2. Preencha `ASAAS_API_KEY` e `ASAAS_WEBHOOK_TOKEN`
3. Webhook URL: `https://seu-dominio.com/api/webhooks/asaas`

Sem Asaas, pagamentos rodam em **modo demo** com PIX fictício.

### 4. Rode o projeto

```bash
npm run dev
```

Acesse [http://localhost:3000](http://localhost:3000)

## Estrutura

```
src/
  app/
    page.tsx              # Landing
    signup/ login/        # Auth
    app/                  # Dashboard do casal
    s/[slug]/             # Site público do casamento
    api/                  # RSVP, pagamentos, webhooks
  components/
    wedding/              # Templates do site
    marketing/            # Landing components
  lib/
    auth/                 # Neon Auth (servidor e navegador)
    server/               # Banco (db.ts), fotos (storage.ts), casal logado (tenant.ts)
    asaas.ts              # Integração pagamentos
    constants.ts          # Planos e taxas
```

## Deploy (Vercel)

1. Push para GitHub
2. Importe no Vercel
3. Configure env vars
4. Domínio wildcard: `*.nossocasamento.com.br` → Vercel
5. Registre domínio master no Hostinger, DNS no Cloudflare

## Marketplace (fases 2 a 4 do plano de negócios)

Roda no navegador (localStorage) para funcionar na prévia estática; as tabelas já existem no Neon (`db/schema.sql`), mas as telas ainda não estão ligadas a elas. Fornecedores e preços de demonstração são fictícios e marcados como "exemplo".

- `/casal` — quanto falta: contratar, pagar, responder; orçamento por categoria
- `/fornecedores` — busca com preço calculado pelos convidados, filtros, comparador
- `/fornecedores/perfil?id=` — pacotes, avaliações, pedido de orçamento
- `/contratos` — proposta, contrato com assinatura, parcelas, avaliação
- `/painel-fornecedor` — pedidos, agenda, pacotes, recebimentos, desempenho, plano Pro
- `/painel-fornecedor/cadastro` — vitrine grátis com CNPJ validado
- `/assessoria` — carteira de casais, tarefas, indicação
- `/dia-d` — cronograma, equipe, check-in
- `/servicos` — antecipação, crédito, seguro, lua de mel e cidades (lista de espera)

## Rotas públicas do casal

- `/s/{slug}` — homepage
- `/s/{slug}/rsvp` — confirmar presença
- `/s/{slug}/presentes` — lista de presentes
- `/s/{slug}/presentes/{id}` — checkout

## Licença

Proprietário — uso interno.
