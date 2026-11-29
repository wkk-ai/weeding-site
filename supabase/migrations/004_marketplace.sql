-- Marketplace de fornecedores, contratos, parcelas, avaliações e assessoria.
-- Espelha src/lib/marketplace.ts (que hoje roda em localStorage na prévia).
-- Seguro para rodar de novo.

create table if not exists public.vendors (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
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
  position integer not null default 0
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
  planner_user_id uuid references auth.users(id),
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
  planner_user_id uuid not null references auth.users(id) on delete cascade,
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
  user_id uuid references auth.users(id) on delete set null,
  service text not null,
  created_at timestamptz not null default now()
);

alter table public.guests add column if not exists checked_in_at timestamptz;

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

-- Vitrine pública: qualquer um lê fornecedor publicado, pacotes e datas ocupadas.
drop policy if exists vendors_public on public.vendors;
create policy vendors_public on public.vendors for select using (published or user_id = auth.uid());
drop policy if exists vendors_owner on public.vendors;
create policy vendors_owner on public.vendors for all using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists packages_public on public.vendor_packages;
create policy packages_public on public.vendor_packages for select using (
  exists (select 1 from public.vendors v where v.id = vendor_id and (v.published or v.user_id = auth.uid()))
);
drop policy if exists packages_owner on public.vendor_packages;
create policy packages_owner on public.vendor_packages for all using (
  exists (select 1 from public.vendors v where v.id = vendor_id and v.user_id = auth.uid())
) with check (
  exists (select 1 from public.vendors v where v.id = vendor_id and v.user_id = auth.uid())
);

drop policy if exists blocked_public on public.vendor_blocked_dates;
create policy blocked_public on public.vendor_blocked_dates for select using (true);
drop policy if exists blocked_owner on public.vendor_blocked_dates;
create policy blocked_owner on public.vendor_blocked_dates for all using (
  exists (select 1 from public.vendors v where v.id = vendor_id and v.user_id = auth.uid())
) with check (
  exists (select 1 from public.vendors v where v.id = vendor_id and v.user_id = auth.uid())
);

-- Conversa: só o casal dono, o fornecedor dono e a assessoria convidada pelo casal.
create or replace function public.can_see_thread(t uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.quote_threads q
    left join public.tenants tn on tn.id = q.tenant_id
    left join public.vendors v on v.id = q.vendor_id
    left join public.planner_clients pc on pc.tenant_id = q.tenant_id and pc.planner_user_id = auth.uid()
    where q.id = t and (tn.user_id = auth.uid() or v.user_id = auth.uid() or pc.planner_user_id is not null)
  );
$$;

drop policy if exists threads_parties on public.quote_threads;
create policy threads_parties on public.quote_threads for select using (public.can_see_thread(id));
drop policy if exists threads_couple_insert on public.quote_threads;
create policy threads_couple_insert on public.quote_threads for insert with check (
  exists (select 1 from public.tenants tn where tn.id = tenant_id and tn.user_id = auth.uid())
);
drop policy if exists threads_parties_update on public.quote_threads;
create policy threads_parties_update on public.quote_threads for update using (public.can_see_thread(id));

drop policy if exists messages_parties on public.thread_messages;
create policy messages_parties on public.thread_messages for all using (public.can_see_thread(thread_id)) with check (public.can_see_thread(thread_id));
drop policy if exists proposals_parties on public.proposals;
create policy proposals_parties on public.proposals for select using (public.can_see_thread(thread_id));
drop policy if exists proposals_vendor on public.proposals;
create policy proposals_vendor on public.proposals for insert with check (
  exists (select 1 from public.quote_threads q join public.vendors v on v.id = q.vendor_id where q.id = thread_id and v.user_id = auth.uid())
);
drop policy if exists contracts_parties on public.contracts;
create policy contracts_parties on public.contracts for select using (public.can_see_thread(thread_id));

-- Parcelas: só leitura para as partes. Pagamento muda via webhook do Asaas (service role).
drop policy if exists installments_parties on public.contract_installments;
create policy installments_parties on public.contract_installments for select using (
  exists (select 1 from public.contracts c where c.id = contract_id and public.can_see_thread(c.thread_id))
);

drop policy if exists reviews_public on public.vendor_reviews;
create policy reviews_public on public.vendor_reviews for select using (true);

drop policy if exists planner_self on public.planner_clients;
create policy planner_self on public.planner_clients for select using (
  planner_user_id = auth.uid() or exists (select 1 from public.tenants tn where tn.id = tenant_id and tn.user_id = auth.uid())
);
drop policy if exists planner_invite on public.planner_clients;
create policy planner_invite on public.planner_clients for insert with check (
  exists (select 1 from public.tenants tn where tn.id = tenant_id and tn.user_id = auth.uid())
);

drop policy if exists dayplan_parties on public.day_plan_items;
create policy dayplan_parties on public.day_plan_items for all using (
  exists (select 1 from public.tenants tn where tn.id = tenant_id and tn.user_id = auth.uid())
  or exists (select 1 from public.planner_clients pc where pc.tenant_id = day_plan_items.tenant_id and pc.planner_user_id = auth.uid())
);

drop policy if exists waitlist_insert on public.waitlist;
create policy waitlist_insert on public.waitlist for insert with check (user_id is null or user_id = auth.uid());
