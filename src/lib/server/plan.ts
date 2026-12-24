import "server-only";
import { z } from "zod";
import { db, query, queryOne } from "@/lib/server/db";
import type { Tenant } from "@/lib/types";
import type { PlanGuest, Rite } from "@/lib/planning";
import { emptyAccountPlan, type DataPatch, type PlanBundle, type PlanPatch } from "@/lib/plan-sync";

// Plano do casal na conta. Quem chama já conferiu o login; toda consulta filtra pelo casal.

const text = (max: number) => z.string().max(max);
const day = z.iso.date();
const uuid = z.string().uuid();

const guestFields = {
  name: z.string().trim().min(1).max(120),
  status: z.enum(["pending", "confirmed", "declined"]),
  meal: text(300),
  events: z.array(text(40)).max(10),
  plusOne: text(200),
  partySize: z.number().int().min(1).max(50),
  table: z.number().int().min(1).max(500).nullable(),
  address: text(400),
};

const patchSchema = z.object({
  wedding: z
    .object({
      p1: z.string().trim().min(1).max(80),
      p2: z.string().trim().min(1).max(80),
      date: day,
      city: text(120),
      rite: z.enum(["civil", "igreja", "os dois"]),
      guestsTarget: z.number().min(0).max(5000).transform(Math.round),
      budget: z.number().min(0).max(100_000_000),
    })
    .partial()
    .optional(),
  data: z
    .object({
      perHead: z.number().min(0).max(1_000_000),
      face: z.enum(["jardim", "noite", "papel", "costa"]),
      assessora: z.boolean(),
      assessoraNome: text(120),
      tasks: z.array(z.object({ id: text(80), title: text(300), hint: text(500), done: z.boolean() })).max(500),
      quotes: z.array(z.object({ name: text(200), perHead: z.number().min(0).max(1_000_000) })).max(50),
      notes: z.array(z.object({ who: text(120), text: text(4000) })).max(500),
      hotels: z.array(z.object({ name: text(200), price: z.number().min(0), rooms: z.number().min(0) })).max(50),
      compare: z.array(text(120)).max(10),
      favorites: z.array(text(120)).max(500),
      categoryBudget: z.record(text(40), z.number().min(0).max(100_000_000)),
      dayPlan: z.array(z.object({ time: text(5), what: text(300), who: text(200), done: z.boolean() })).max(200),
    })
    .partial()
    .optional(),
  guests: z
    .object({
      add: z.array(z.object({ id: uuid, ...guestFields })).max(3000),
      change: z.array(z.object({ id: uuid, fields: z.object(guestFields).partial() })).max(3000),
      remove: z.array(uuid).max(3000),
    })
    .optional(),
  checkins: z.object({ arrived: z.array(uuid).max(5000), left: z.array(uuid).max(5000) }).optional(),
});

/** A mudança veio da tela aberta por este casal, e não de outra conta usada antes no mesmo navegador. */
export const saveSchema = z.object({ tenantId: uuid, patch: patchSchema });

type TenantPlanRow = Tenant & {
  city: string | null;
  guest_target: number | null;
  budget_cents: number | null;
  rite: Rite | null;
};

type GuestRow = {
  id: string;
  name: string;
  rsvp_status: PlanGuest["status"];
  meal_choice: string | null;
  events: string[] | null;
  plus_one_name: string | null;
  party_size: number;
  kids: number;
  table_no: number | null;
  address: string | null;
  checked_in_at: string | null;
};

export async function loadPlanBundle(tenantId: string): Promise<PlanBundle | null> {
  const [t, saved, guests, gifts] = await Promise.all([
    queryOne<TenantPlanRow>("select * from tenants where id = $1", [tenantId]),
    queryOne<{ data: DataPatch }>("select data from couple_plans where tenant_id = $1", [tenantId]),
    query<GuestRow>(
      `select id, name, rsvp_status, meal_choice, events, plus_one_name, party_size, kids, table_no, address, checked_in_at
         from guests where tenant_id = $1 order by created_at desc, name`,
      [tenantId],
    ),
    queryOne<{ total: number }>("select coalesce(sum(funded_cents), 0)::bigint as total from gifts where tenant_id = $1", [tenantId]),
  ]);
  if (!t) return null;
  const base = emptyAccountPlan();
  const { compare, favorites, categoryBudget, dayPlan, ...data } = saved?.data ?? {};
  return {
    plan: {
      ...base.plan,
      ...data,
      p1: t.partner1_name,
      p2: t.partner2_name,
      date: t.wedding_date,
      city: t.city ?? "",
      rite: t.rite ?? base.plan.rite,
      guestsTarget: t.guest_target ?? 0,
      budget: (t.budget_cents ?? 0) / 100,
      pixReceived: Number(gifts?.total ?? 0) / 100,
      guests: guests.map((g) => ({
        id: g.id,
        name: g.name,
        status: g.rsvp_status,
        meal: g.meal_choice ?? "",
        events: g.events ?? [],
        plusOne: g.plus_one_name ?? "",
        partySize: g.party_size,
        kids: g.kids,
        table: g.table_no,
        address: g.address ?? "",
      })),
    },
    extra: {
      compare: compare ?? base.extra.compare,
      favorites: favorites ?? base.extra.favorites,
      categoryBudget: categoryBudget ?? base.extra.categoryBudget,
      dayPlan: dayPlan ?? base.extra.dayPlan,
      checkins: guests.filter((g) => g.checked_in_at).map((g) => g.id),
    },
  };
}

const GUEST_COLUMNS: Record<keyof typeof guestFields, string> = {
  name: "name",
  status: "rsvp_status",
  meal: "meal_choice",
  events: "events",
  plusOne: "plus_one_name",
  partySize: "party_size",
  table: "table_no",
  address: "address",
};

/** Texto vazio vira null no banco, como no resto da tabela de convidados. */
const guestValue = (key: keyof typeof guestFields, v: unknown) =>
  (key === "meal" || key === "plusOne" || key === "address") && v === "" ? null : v;

/** Grava a mudança inteira ou nada (uma transação só). */
export async function savePlanPatch(tenantId: string, patch: PlanPatch) {
  const sql = db();
  const steps: ReturnType<typeof sql.query>[] = [];
  const run = (q: string, params: unknown[]) => steps.push(sql.query(q, params));

  const w = patch.wedding;
  if (w) {
    run(
      `update tenants set
         partner1_name = coalesce($2, partner1_name), partner2_name = coalesce($3, partner2_name),
         wedding_date = coalesce($4::date, wedding_date), city = coalesce($5, city), rite = coalesce($6, rite),
         guest_target = coalesce($7::int, guest_target), budget_cents = coalesce($8::bigint, budget_cents), updated_at = now()
       where id = $1`,
      [
        tenantId,
        w.p1 ?? null,
        w.p2 ?? null,
        w.date ?? null,
        w.city ?? null,
        w.rite ?? null,
        w.guestsTarget ?? null,
        w.budget == null ? null : Math.round(w.budget * 100),
      ],
    );
  }

  if (patch.data) {
    // Junta só as partes que mudaram: quem mexeu nas notas não apaga as tarefas de outra tela.
    run(
      `insert into couple_plans (tenant_id, data) values ($1, $2::jsonb)
       on conflict (tenant_id) do update set data = couple_plans.data || excluded.data, updated_at = now()`,
      [tenantId, JSON.stringify(patch.data)],
    );
  }

  const g = patch.guests;
  if (g?.remove.length) run("delete from guests where tenant_id = $1 and id = any($2::uuid[])", [tenantId, g.remove]);
  if (g?.add.length) {
    // Repetir o envio (conexão caiu no meio) não duplica: o id já vem da tela.
    run(
      `insert into guests (id, tenant_id, name, rsvp_status, meal_choice, events, plus_one, plus_one_name, party_size, table_no, address)
       select x.id, $1, x.name, x.status::rsvp_status, nullif(x.meal, ''), x.events, x."plusOne" <> '', nullif(x."plusOne", ''),
              x."partySize", x."table", nullif(x.address, '')
         from jsonb_to_recordset($2::jsonb) as x(id uuid, name text, status text, meal text, events text[], "plusOne" text,
              "partySize" int, "table" int, address text)
       on conflict (id) do nothing`,
      [tenantId, JSON.stringify(g.add)],
    );
  }
  for (const c of g?.change ?? []) {
    const keys = Object.keys(c.fields) as (keyof typeof guestFields)[];
    if (!keys.length) continue;
    const sets = keys.map((k, i) => `${GUEST_COLUMNS[k]} = $${i + 3}`);
    if (keys.includes("plusOne")) sets.push(`plus_one = ${c.fields.plusOne ? "true" : "false"}`);
    run(`update guests set ${sets.join(", ")} where tenant_id = $1 and id = $2`, [
      tenantId,
      c.id,
      ...keys.map((k) => guestValue(k, c.fields[k])),
    ]);
  }

  if (patch.checkins?.arrived.length)
    run("update guests set checked_in_at = coalesce(checked_in_at, now()) where tenant_id = $1 and id = any($2::uuid[])", [
      tenantId,
      patch.checkins.arrived,
    ]);
  if (patch.checkins?.left.length)
    run("update guests set checked_in_at = null where tenant_id = $1 and id = any($2::uuid[])", [tenantId, patch.checkins.left]);

  if (steps.length) await sql.transaction(steps);
}
