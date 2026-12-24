-- Nosso Casamento: esquema completo do banco no Neon.
-- Usuários ficam em neon_auth."user" (Neon Auth). O site acessa o banco só pelo servidor,
-- com o papel dono; RLS ligado sem políticas bloqueia qualquer outro papel.
-- Rodar uma vez num banco novo.
create extension if not exists "pgcrypto";

create type plan_type as enum ('free', 'essential', 'complete');
create type rsvp_status as enum ('pending', 'confirmed', 'declined');
create type gift_status as enum ('active', 'funded', 'hidden');
create type transaction_status as enum ('pending', 'confirmed', 'failed', 'refunded');
create type payment_method as enum ('pix', 'card');

create table public.tenants (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references neon_auth."user"(id) on delete cascade,
  slug text not null unique,
  partner1_name text not null,
  partner2_name text not null,
  wedding_date date not null,
  plan plan_type not null default 'free',
  plan_paid_at timestamptz,
  published boolean not null default false,
  password_hash text,
  asaas_wallet_id text,
  pix_key text,
  site_password text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.sites (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null unique references public.tenants(id) on delete cascade,
  template_id text not null default 'classic',
  theme_color text not null default '#8b5a6b',
  content jsonb not null default '{}'::jsonb,
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.guests (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  name text not null,
  email text,
  phone text,
  rsvp_status rsvp_status not null default 'pending',
  meal_choice text,
  plus_one boolean not null default false,
  notes text,
  created_at timestamptz not null default now()
);

create table public.gifts (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  title text not null,
  description text,
  price_cents integer not null check (price_cents > 0),
  funded_cents integer not null default 0 check (funded_cents >= 0),
  status gift_status not null default 'active',
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

create table public.transactions (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  gift_id uuid references public.gifts(id) on delete set null,
  guest_name text not null,
  guest_email text,
  amount_cents integer not null,
  platform_fee_cents integer not null default 0,
  processing_fee_cents integer not null default 0,
  payment_method payment_method not null,
  status transaction_status not null default 'pending',
  asaas_payment_id text unique,
  created_at timestamptz not null default now()
);

create table public.domains (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  domain text not null unique,
  verified boolean not null default false,
  created_at timestamptz not null default now()
);

create index idx_tenants_user on public.tenants(user_id);
create index idx_tenants_slug on public.tenants(slug);
create index idx_guests_tenant on public.guests(tenant_id);
create index idx_gifts_tenant on public.gifts(tenant_id);
create index idx_transactions_tenant on public.transactions(tenant_id);

alter table public.tenants enable row level security;
alter table public.sites enable row level security;
alter table public.guests enable row level security;
alter table public.gifts enable row level security;
alter table public.transactions enable row level security;
alter table public.domains enable row level security;

-- Gift photos, guest party size, gift messages

alter table public.gifts
  add column if not exists photo_url text;

alter table public.guests
  add column if not exists plus_one_name text,
  add column if not exists party_size integer not null default 1,
  add column if not exists kids integer not null default 0;

alter table public.transactions
  add column if not exists message text;

alter table public.tenants
  add column if not exists custom_domain text;

-- Planning extras. Safe if already present.
alter table public.guests
  add column if not exists address text,
  add column if not exists events text[] not null default '{}';

alter table public.tenants
  add column if not exists city text,
  add column if not exists guest_target integer,
  add column if not exists budget_cents bigint,
  add column if not exists rite text;

-- Marketplace de fornecedores, contratos, parcelas, avaliações e assessoria.
-- Espelha src/lib/marketplace.ts (que hoje roda em localStorage na prévia).
-- Seguro para rodar de novo.

create table if not exists public.vendors (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references neon_auth."user"(id) on delete cascade,
  name text not null,
  cnpj text not null,
  category text not null check (category in ('espaco','buffet','decoracao','foto','beleza','vestido','musica','convites','doces')),
  city text not null,
  district text not null,
  capacity_min integer not null default 0,
  capacity_max integer not null default 9999,
  pricing text not null default 'completo' check (pricing in ('completo','a_partir')),
  about text,
  instagram text,
  verification_refs text,
  photo_url text,
  verified boolean not null default false,
  pro boolean not null default false,
  asaas_wallet_id text,
  published boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.vendor_packages (
  id uuid primary key default gen_random_uuid(),
  vendor_id uuid not null references public.vendors(id) on delete cascade,
  name text not null,
  unit text not null check (unit in ('fixo','por_pessoa','por_hora')),
  price_cents integer not null check (price_cents > 0),
  hours integer,
  min_guests integer,
  max_guests integer,
  includes text[] not null default '{}',
  position integer not null default 0,
  addon boolean not null default false
);

create table if not exists public.vendor_blocked_dates (
  vendor_id uuid not null references public.vendors(id) on delete cascade,
  day date not null,
  primary key (vendor_id, day)
);

create table if not exists public.quote_threads (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  vendor_id uuid not null references public.vendors(id) on delete cascade,
  status text not null default 'pedido' check (status in ('pedido','proposta','visita','contrato','recusado')),
  guests integer not null,
  wedding_date date,
  budget_cents bigint,
  style text,
  couple_phone_shared boolean not null default false,
  planner_user_id uuid references neon_auth."user"(id),
  created_at timestamptz not null default now(),
  first_vendor_reply_at timestamptz
);

create table if not exists public.thread_messages (
  id uuid primary key default gen_random_uuid(),
  thread_id uuid not null references public.quote_threads(id) on delete cascade,
  sender text not null check (sender in ('casal','fornecedor','sistema')),
  body text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.proposals (
  id uuid primary key default gen_random_uuid(),
  thread_id uuid not null references public.quote_threads(id) on delete cascade,
  package_id uuid references public.vendor_packages(id),
  total_cents bigint not null check (total_cents > 0),
  deposit_pct numeric(5,4) not null default 0.3,
  installments integer not null default 1 check (installments between 1 and 12),
  valid_until date not null,
  note text,
  created_at timestamptz not null default now()
);

create table if not exists public.contracts (
  id uuid primary key default gen_random_uuid(),
  thread_id uuid not null unique references public.quote_threads(id) on delete cascade,
  proposal_id uuid not null references public.proposals(id),
  body text not null,
  commission_pct numeric(5,4) not null default 0.06,
  planner_referral_pct numeric(5,4) not null default 0,
  signed_couple_name text,
  signed_couple_at timestamptz,
  signed_vendor_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.contract_installments (
  id uuid primary key default gen_random_uuid(),
  contract_id uuid not null references public.contracts(id) on delete cascade,
  n integer not null,
  due_date date not null,
  amount_cents bigint not null check (amount_cents > 0),
  status text not null default 'aberta' check (status in ('aberta','paga','falhou','estornada')),
  method text check (method in ('pix','boleto','cartao','cartao_parcelado')),
  asaas_payment_id text unique,
  paid_at timestamptz,
  unique (contract_id, n)
);

create table if not exists public.vendor_reviews (
  id uuid primary key default gen_random_uuid(),
  contract_id uuid not null unique references public.contracts(id) on delete cascade,
  vendor_id uuid not null references public.vendors(id) on delete cascade,
  author text not null,
  stars integer not null check (stars between 1 and 5),
  quality integer not null check (quality between 1 and 5),
  punctuality integer not null check (punctuality between 1 and 5),
  value integer not null check (value between 1 and 5),
  service integer not null check (service between 1 and 5),
  body text not null,
  vendor_reply text,
  created_at timestamptz not null default now()
);

create table if not exists public.planner_clients (
  planner_user_id uuid not null references neon_auth."user"(id) on delete cascade,
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  invited_at timestamptz not null default now(),
  primary key (planner_user_id, tenant_id)
);

create table if not exists public.day_plan_items (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  at_time time not null,
  what text not null,
  who text,
  done boolean not null default false
);

create table if not exists public.waitlist (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references neon_auth."user"(id) on delete set null,
  service text not null,
  created_at timestamptz not null default now()
);

alter table public.guests add column if not exists checked_in_at timestamptz;

create unique index if not exists vendors_user_uidx on public.vendors (user_id);
create index if not exists vendors_search_idx on public.vendors (city, category) where published;
create index if not exists threads_vendor_idx on public.quote_threads (vendor_id, status);
create index if not exists threads_tenant_idx on public.quote_threads (tenant_id);
create index if not exists installments_due_idx on public.contract_installments (status, due_date);

alter table public.vendors enable row level security;
alter table public.vendor_packages enable row level security;
alter table public.vendor_blocked_dates enable row level security;
alter table public.quote_threads enable row level security;
alter table public.thread_messages enable row level security;
alter table public.proposals enable row level security;
alter table public.contracts enable row level security;
alter table public.contract_installments enable row level security;
alter table public.vendor_reviews enable row level security;
alter table public.planner_clients enable row level security;
alter table public.day_plan_items enable row level security;
alter table public.waitlist enable row level security;

-- Pagamentos reais pelo Asaas: cliente do casal e do fornecedor, Plano Pro e link de cada parcela.
alter table public.tenants add column if not exists asaas_customer_id text;
alter table public.vendors add column if not exists asaas_customer_id text;
alter table public.vendors add column if not exists pro_subscription_id text;
alter table public.vendors add column if not exists pro_until timestamptz;
alter table public.contract_installments add column if not exists pay_url text;
alter table public.contract_installments add column if not exists pix_payload text;

-- Plano do casal na conta (tarefas, propostas anotadas, notas, roteiro, orçamento por categoria).
-- Nomes, data, cidade, convidados previstos e orçamento total ficam em tenants; convidados, em guests.
create table if not exists public.couple_plans (
  tenant_id uuid primary key references public.tenants(id) on delete cascade,
  data jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.couple_plans enable row level security;
alter table public.guests add column if not exists table_no integer;
