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
});

export async function POST(request: Request) {
  const body = await request.json();
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Dados inválidos" }, { status: 400 });
  }

  const { slug, name, email, phone, rsvp_status, meal_choice, notes, plus_one, plus_one_name, party_size, kids } = parsed.data;

  const tenant = await queryOne<{ id: string; plan: string }>(
    "select id, plan from tenants where slug = $1 and published",
    [slug],
  );

  if (!tenant) {
    return NextResponse.json({ error: "Site não encontrado" }, { status: 404 });
  }

  const plan = PLANS[tenant.plan as keyof typeof PLANS];

  const counted = await queryOne<{ n: number }>(
    "select count(*)::int as n from guests where tenant_id = $1",
    [tenant.id],
  );

  if ((counted?.n ?? 0) >= plan.maxGuests) {
    return NextResponse.json(
      { error: "Limite de convidados atingido para este plano" },
      { status: 403 },
    );
  }

  await query(
    `insert into guests (tenant_id, name, email, phone, rsvp_status, meal_choice, notes,
       plus_one, plus_one_name, party_size, kids)
     values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)`,
    [
      tenant.id,
      name,
      email || null,
      phone || null,
      rsvp_status,
      meal_choice || null,
      notes || null,
      plus_one ?? false,
      plus_one_name || null,
      party_size ?? 1,
      kids ?? 0,
    ],
  );

  return NextResponse.json({ ok: true });
}
