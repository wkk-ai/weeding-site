import { NextResponse } from "next/server";
import { query, queryOne } from "@/lib/server/db";
import { z } from "zod";
import { PLANS } from "@/lib/constants";

const schema = z.object({
  slug: z.string(),
  name: z.string().min(2),
  email: z.string().email().optional().or(z.literal("")),
  phone: z.string().optional(),
  rsvp_status: z.enum(["confirmed", "declined"]),
  meal_choice: z.string().optional(),
  notes: z.string().optional(),
  plus_one: z.boolean().optional(),
  plus_one_name: z.string().optional(),
  party_size: z.number().int().min(1).optional(),
  kids: z.number().int().min(0).optional(),
  events: z.array(z.string().max(40)).max(10).optional(),
});

/** Nome sem acento, minúsculo e sem espaço sobrando, para achar o convidado já na lista. */
const norm = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\s+/g, " ").trim();

export async function POST(request: Request) {
  const body = await request.json();
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Dados inválidos" }, { status: 400 });
  }

  const { slug, name, email, phone, rsvp_status, meal_choice, notes, plus_one, plus_one_name, party_size, kids, events } = parsed.data;

  const tenant = await queryOne<{ id: string; plan: string }>(
    "select id, plan from tenants where slug = $1 and published",
    [slug],
  );

  if (!tenant) {
    return NextResponse.json({ error: "Site não encontrado" }, { status: 404 });
  }

  const plan = PLANS[tenant.plan as keyof typeof PLANS];

  // Convidado que já está na lista do casal (mesmo e-mail, ou mesmo nome) é atualizado, não duplicado.
  const list = await query<{ id: string; name: string; email: string | null; rsvp_status: string }>(
    "select id, name, email, rsvp_status from guests where tenant_id = $1",
    [tenant.id],
  );
  const mail = email?.trim().toLowerCase();
  const match =
    (mail ? list.find((g) => g.email?.trim().toLowerCase() === mail) : undefined) ??
    list.find((g) => norm(g.name) === norm(name));

  const values = [
    email || null,
    phone || null,
    rsvp_status,
    meal_choice || null,
    notes || null,
    plus_one ?? false,
    plus_one_name || null,
    party_size ?? 1,
    kids ?? 0,
    events ?? [],
  ];

  if (match) {
    await query(
      `update guests set email = coalesce($2, email), phone = coalesce($3, phone), rsvp_status = $4,
              meal_choice = coalesce($5, meal_choice), notes = coalesce($6, notes), plus_one = $7, plus_one_name = $8,
              party_size = $9, kids = $10, events = $11
        where id = $1`,
      [match.id, ...values],
    );
    return NextResponse.json({ ok: true });
  }

  // O limite do plano é de confirmações: a lista que o casal monta no planejamento não conta.
  if (list.filter((g) => g.rsvp_status !== "pending").length >= plan.maxGuests) {
    return NextResponse.json(
      { error: "Limite de convidados atingido para este plano" },
      { status: 403 },
    );
  }

  await query(
    `insert into guests (tenant_id, name, email, phone, rsvp_status, meal_choice, notes,
       plus_one, plus_one_name, party_size, kids, events)
     values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)`,
    [tenant.id, name, ...values],
  );

  return NextResponse.json({ ok: true });
}
