import "server-only";
import { query, queryOne } from "@/lib/server/db";
import {
  buildInstallments,
  categoryOf,
  money,
  money2,
  type CategoryId,
  type Installment,
  type Pkg,
  type PriceUnit,
  type Review,
  type Thread,
  type ThreadStatus,
  type Vendor,
} from "@/lib/marketplace";

// Marketplace de verdade: fornecedores, pedidos, propostas, contratos e avaliações no banco.
// Converte as linhas do banco para os mesmos formatos que as telas já usam (Vendor, Thread).

type VendorRow = {
  id: string;
  user_id: string;
  name: string;
  category: CategoryId;
  city: string;
  district: string;
  capacity_min: number;
  capacity_max: number;
  pricing: "completo" | "a_partir";
  about: string | null;
  photo_url: string | null;
  verified: boolean;
  pro: boolean;
  published: boolean;
  asaas_wallet_id: string | null;
};

const cents = (reais: number) => Math.round(reais * 100);
const reais = (c: number) => Math.round(c) / 100;

export async function loadVendors(where: "published" | { userId: string } | { ids: string[] }) {
  const rows =
    where === "published"
      ? await query<VendorRow>("select * from vendors where published order by created_at")
      : "userId" in where
        ? await query<VendorRow>("select * from vendors where user_id = $1", [where.userId])
        : where.ids.length
          ? await query<VendorRow>("select * from vendors where id = any($1::uuid[])", [where.ids])
          : [];
  if (!rows.length) return [];
  const ids = rows.map((r) => r.id);
  const [pkgs, blocked, reviews, speed] = await Promise.all([
    query<{
      id: string;
      vendor_id: string;
      name: string;
      unit: PriceUnit;
      price_cents: number;
      hours: number | null;
      min_guests: number | null;
      max_guests: number | null;
      includes: string[];
      addon: boolean;
    }>("select * from vendor_packages where vendor_id = any($1::uuid[]) order by position", [ids]),
    query<{ vendor_id: string; day: string }>(
      "select vendor_id, day from vendor_blocked_dates where vendor_id = any($1::uuid[]) order by day",
      [ids],
    ),
    query<{
      id: string;
      vendor_id: string;
      author: string;
      stars: number;
      quality: number;
      punctuality: number;
      value: number;
      service: number;
      body: string;
      vendor_reply: string | null;
      created_at: string;
    }>("select * from vendor_reviews where vendor_id = any($1::uuid[]) order by created_at desc", [ids]),
    // Tempo e taxa de resposta medidos nos pedidos reais (sem pedido, fica zero e a tela não mostra).
    query<{ vendor_id: string; hours: number | null; rate: number | null }>(
      `select vendor_id,
              avg(extract(epoch from (first_vendor_reply_at - created_at)) / 3600) as hours,
              avg(case when first_vendor_reply_at is not null then 1 else 0 end) as rate
         from quote_threads where vendor_id = any($1::uuid[]) group by vendor_id`,
      [ids],
    ),
  ]);
  return rows.map(
    (r): Vendor => ({
      id: r.id,
      name: r.name,
      category: r.category,
      city: r.city,
      district: r.district,
      capacityMin: r.capacity_min,
      capacityMax: r.capacity_max,
      pricing: r.pricing,
      packages: pkgs
        .filter((p) => p.vendor_id === r.id)
        .map(
          (p): Pkg => ({
            id: p.id,
            name: p.name,
            unit: p.unit,
            price: reais(p.price_cents),
            ...(p.hours ? { hours: p.hours } : {}),
            ...(p.min_guests ? { minGuests: p.min_guests } : {}),
            ...(p.max_guests ? { maxGuests: p.max_guests } : {}),
            ...(p.addon ? { addon: true } : {}),
            includes: p.includes,
          }),
        ),
      blockedDates: blocked.filter((b) => b.vendor_id === r.id).map((b) => b.day),
      responseHours: Math.round(Number(speed.find((s) => s.vendor_id === r.id)?.hours ?? 0)),
      responseRate: Number(speed.find((s) => s.vendor_id === r.id)?.rate ?? 0),
      verified: r.verified,
      pro: r.pro,
      about: r.about ?? "",
      photo: r.photo_url ?? "/photos/flores.jpg",
      reviews: reviews
        .filter((x) => x.vendor_id === r.id)
        .map(
          (x): Review => ({
            id: x.id,
            author: x.author,
            stars: x.stars,
            quality: x.quality,
            punctuality: x.punctuality,
            value: x.value,
            service: x.service,
            text: x.body,
            date: x.created_at.slice(0, 10),
            verified: true,
            ...(x.vendor_reply ? { reply: x.vendor_reply } : {}),
          }),
        ),
      demo: false,
      remote: true,
      canReceive: Boolean(r.asaas_wallet_id),
    }),
  );
}

type ThreadRow = {
  id: string;
  tenant_id: string;
  vendor_id: string;
  status: ThreadStatus;
  guests: number;
  wedding_date: string | null;
  budget_cents: number | null;
  style: string | null;
  created_at: string;
};

export async function loadThreads(where: { tenantId?: string | null; vendorIds?: string[] }) {
  const rows = await query<ThreadRow>(
    `select * from quote_threads
      where ($1::uuid is not null and tenant_id = $1) or vendor_id = any($2::uuid[])
      order by created_at desc`,
    [where.tenantId ?? null, where.vendorIds ?? []],
  );
  if (!rows.length) return [];
  const ids = rows.map((r) => r.id);
  const [messages, proposals, contracts] = await Promise.all([
    query<{ thread_id: string; sender: Thread["messages"][number]["from"]; body: string; created_at: string }>(
      "select thread_id, sender, body, created_at from thread_messages where thread_id = any($1::uuid[]) order by created_at",
      [ids],
    ),
    query<{
      id: string;
      thread_id: string;
      package_id: string | null;
      total_cents: number;
      deposit_pct: number;
      installments: number;
      valid_until: string;
      note: string | null;
    }>(
      "select distinct on (thread_id) * from proposals where thread_id = any($1::uuid[]) order by thread_id, created_at desc",
      [ids],
    ),
    query<{
      id: string;
      thread_id: string;
      signed_couple_name: string | null;
      signed_couple_at: string | null;
      signed_vendor_at: string | null;
      body: string;
      vendor_name: string;
      reviewed: boolean;
    }>(
      `select c.*, v.name as vendor_name,
              exists (select 1 from vendor_reviews r where r.contract_id = c.id) as reviewed
         from contracts c
         join quote_threads q on q.id = c.thread_id
         join vendors v on v.id = q.vendor_id
        where c.thread_id = any($1::uuid[])`,
      [ids],
    ),
  ]);
  const contractIds = contracts.map((c) => c.id);
  const installments = contractIds.length
    ? await query<{
        contract_id: string;
        n: number;
        due_date: string;
        amount_cents: number;
        status: string;
        method: string | null;
        paid_at: string | null;
        pay_url: string | null;
        pix_payload: string | null;
      }>("select * from contract_installments where contract_id = any($1::uuid[]) order by n", [contractIds])
    : [];

  return rows.map((r): Thread => {
    const p = proposals.find((x) => x.thread_id === r.id);
    const c = contracts.find((x) => x.thread_id === r.id);
    const signedAt =
      c?.signed_couple_at && c?.signed_vendor_at
        ? [c.signed_couple_at, c.signed_vendor_at].sort()[1]
        : undefined;
    return {
      id: r.id,
      vendorId: r.vendor_id,
      status: r.status,
      createdAt: r.created_at,
      guests: r.guests,
      date: r.wedding_date ?? "",
      budget: r.budget_cents ? reais(r.budget_cents) : 0,
      style: r.style ?? "",
      messages: messages
        .filter((m) => m.thread_id === r.id)
        .map((m) => ({ from: m.sender, text: m.body, at: m.created_at })),
      ...(p
        ? {
            proposal: {
              packageId: p.package_id ?? "",
              total: reais(p.total_cents),
              validUntil: p.valid_until,
              depositPct: p.deposit_pct,
              installments: p.installments,
              note: p.note ?? "",
            },
          }
        : {}),
      ...(c
        ? {
            contract: {
              ...(c.signed_couple_name ? { signedCouple: c.signed_couple_name } : {}),
              ...(c.signed_vendor_at ? { signedVendor: c.vendor_name } : {}),
              ...(signedAt ? { signedAt } : {}),
              installments: installments
                .filter((i) => i.contract_id === c.id)
                .map(
                  (i): Installment => ({
                    n: i.n,
                    due: i.due_date,
                    amount: reais(i.amount_cents),
                    paid: i.status === "paga",
                    ...(i.paid_at ? { paidAt: i.paid_at } : {}),
                    ...(i.method ? { method: i.method as Installment["method"] } : {}),
                    ...(i.pay_url && i.status !== "paga" ? { payUrl: i.pay_url } : {}),
                    ...(i.pix_payload && i.status !== "paga" ? { pixCode: i.pix_payload } : {}),
                  }),
                ),
            },
            reviewed: c.reviewed,
            contractBody: c.body.split("\n"),
          }
        : {}),
      remote: true,
    };
  });
}

/* ---------- ações ---------- */

export type Party = { role: "casal"; tenantId: string; coupleNames: string } | { role: "fornecedor"; vendorId: string };

export async function threadParty(threadId: string, userId: string): Promise<Party | null> {
  const row = await queryOne<{ tenant_user: string; vendor_user: string; tenant_id: string; vendor_id: string; p1: string; p2: string }>(
    `select t.user_id as tenant_user, v.user_id as vendor_user, q.tenant_id, q.vendor_id,
            t.partner1_name as p1, t.partner2_name as p2
       from quote_threads q
       join tenants t on t.id = q.tenant_id
       join vendors v on v.id = q.vendor_id
      where q.id = $1`,
    [threadId],
  );
  if (!row) return null;
  if (row.tenant_user === userId) return { role: "casal", tenantId: row.tenant_id, coupleNames: `${row.p1} e ${row.p2}` };
  if (row.vendor_user === userId) return { role: "fornecedor", vendorId: row.vendor_id };
  return null;
}

export async function addMessage(threadId: string, sender: "casal" | "fornecedor" | "sistema", body: string) {
  await query("insert into thread_messages (thread_id, sender, body) values ($1, $2, $3)", [
    threadId,
    sender,
    body.slice(0, 4000),
  ]);
  if (sender === "fornecedor") {
    await query(
      "update quote_threads set first_vendor_reply_at = coalesce(first_vendor_reply_at, now()) where id = $1",
      [threadId],
    );
  }
}

export async function setStatus(threadId: string, status: ThreadStatus) {
  await query("update quote_threads set status = $1 where id = $2", [status, threadId]);
}

export async function latestProposal(threadId: string) {
  return queryOne<{
    id: string;
    package_id: string | null;
    total_cents: number;
    deposit_pct: number;
    installments: number;
  }>("select * from proposals where thread_id = $1 order by created_at desc limit 1", [threadId]);
}

/** Texto do contrato no servidor, com os dados do banco (o navegador não escolhe o texto). */
export async function contractBody(threadId: string) {
  const row = await queryOne<{
    vendor_id: string;
    guests: number;
    wedding_date: string | null;
    p1: string;
    p2: string;
  }>(
    `select q.vendor_id, q.guests, q.wedding_date, t.partner1_name as p1, t.partner2_name as p2
       from quote_threads q join tenants t on t.id = q.tenant_id where q.id = $1`,
    [threadId],
  );
  const p = await latestProposal(threadId);
  if (!row || !p) return null;
  const [v] = await loadVendors({ ids: [row.vendor_id] });
  const pkg = v?.packages.find((x) => x.id === p.package_id);
  const date = row.wedding_date ? row.wedding_date.split("-").reverse().join("/") : "data a definir";
  return [
    "CONTRATO DE PRESTAÇÃO DE SERVIÇO PARA CASAMENTO (modelo, precisa de revisão jurídica)",
    `Contratante: ${row.p1} e ${row.p2}. Contratado: ${v?.name ?? "fornecedor"}.`,
    `Serviço: ${v ? categoryOf(v.category).label : "serviço"}, pacote "${pkg?.name ?? "personalizado"}", para ${row.guests} convidados em ${date}.`,
    `Inclui: ${(pkg?.includes ?? []).join("; ") || "conforme proposta"}.`,
    `Valor total: ${money2(reais(p.total_cents))}, com sinal de ${Math.round(p.deposit_pct * 100)}% e ${p.installments} parcela(s) até 15 dias antes do evento.`,
    "Cancelamento pelo casal: sinal não devolvido; parcelas pagas além do sinal devolvidas conforme regra acordada na proposta.",
    "Remarcação: uma remarcação sem custo com 90 dias de antecedência, sujeita à agenda do contratado.",
    "Cancelamento pelo contratado: devolução integral do valor pago.",
    "Disputas: mediação pela plataforma em até 5 dias úteis, com base nas mensagens registradas.",
  ].join("\n");
}

export async function createContract(threadId: string) {
  const p = await latestProposal(threadId);
  const t = await queryOne<{ wedding_date: string | null }>("select wedding_date from quote_threads where id = $1", [threadId]);
  const body = await contractBody(threadId);
  if (!p || !t || !body) return false;
  const [c] = await query<{ id: string }>(
    `insert into contracts (thread_id, proposal_id, body) values ($1, $2, $3)
     on conflict (thread_id) do nothing returning id`,
    [threadId, p.id, body],
  );
  if (!c) return true; // já existia
  const list = buildInstallments(reais(p.total_cents), p.deposit_pct, p.installments, t.wedding_date ?? "");
  for (const i of list) {
    await query("insert into contract_installments (contract_id, n, due_date, amount_cents) values ($1, $2, $3, $4)", [
      c.id,
      i.n,
      i.due,
      cents(i.amount),
    ]);
  }
  return true;
}

export { cents, reais, money };
