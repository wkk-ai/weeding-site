import { NextResponse } from "next/server";
import { z } from "zod";
import { getUser } from "@/lib/auth/server";
import { query, queryOne } from "@/lib/server/db";
import { cents } from "@/lib/server/market";
import { CATEGORIES, CITIES } from "@/lib/marketplace";

// Cria a vitrine do fornecedor logado ou muda uma parte dela (pacotes, agenda, preço, texto).

const pkg = z.object({
  id: z.string().optional(),
  name: z.string().trim().min(1).max(120),
  unit: z.enum(["fixo", "por_pessoa", "por_hora"]),
  price: z.number().positive().max(10_000_000),
  hours: z.number().int().positive().max(48).optional(),
  minGuests: z.number().int().positive().optional(),
  maxGuests: z.number().int().positive().optional(),
  addon: z.boolean().optional(),
  includes: z.array(z.string().trim().max(200)).max(30).default([]),
});

const create = z.object({
  name: z.string().trim().min(2).max(120),
  cnpj: z.string().regex(/^\d{14}$/),
  category: z.enum(CATEGORIES.map((c) => c.id) as [string, ...string[]]),
  city: z.enum(CITIES.map((c) => c.id) as [string, ...string[]]),
  district: z.string().trim().min(1).max(120),
  capacityMin: z.number().int().min(0).max(100_000),
  capacityMax: z.number().int().min(0).max(100_000),
  about: z.string().trim().max(600).default(""),
  instagram: z.string().trim().max(120).default(""),
  refs: z.string().trim().max(2000).default(""),
  packages: z.array(pkg).min(1).max(30),
});

const patch = z.object({
  about: z.string().trim().max(600).optional(),
  pricing: z.enum(["completo", "a_partir"]).optional(),
  packages: z.array(pkg).max(30).optional(),
  blockedDates: z.array(z.string().regex(/^\d{4}-\d{2}-\d{2}$/)).max(1000).optional(),
});

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Guarda a lista de pacotes mantendo o id dos que já existiam (propostas antigas continuam apontando para eles). */
async function savePackages(vendorId: string, list: z.infer<typeof pkg>[]) {
  const keep = list.map((p) => p.id).filter((id): id is string => Boolean(id && UUID.test(id)));
  const gone = `select id from vendor_packages where vendor_id = $1 and not (id = any($2::uuid[]))`;
  await query(`update proposals set package_id = null where package_id in (${gone})`, [vendorId, keep]);
  await query(`delete from vendor_packages where id in (${gone})`, [vendorId, keep]);
  let i = 0;
  for (const p of list) {
    const values = [p.name, p.unit, cents(p.price), p.hours ?? null, p.minGuests ?? null, p.maxGuests ?? null, p.includes, i++, p.addon ?? false];
    const updated =
      p.id && UUID.test(p.id)
        ? await query(
            `update vendor_packages set name = $3, unit = $4, price_cents = $5, hours = $6, min_guests = $7, max_guests = $8,
                    includes = $9, position = $10, addon = $11
              where id = $1 and vendor_id = $2 returning id`,
            [p.id, vendorId, ...values],
          )
        : [];
    if (!updated.length) {
      await query(
        `insert into vendor_packages (vendor_id, name, unit, price_cents, hours, min_guests, max_guests, includes, position, addon)
         values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
        [vendorId, ...values],
      );
    }
  }
}

export async function POST(request: Request) {
  const user = await getUser();
  if (!user) return NextResponse.json({ error: "Entre na sua conta primeiro." }, { status: 401 });
  const body = await request.json().catch(() => null);
  const existing = await queryOne<{ id: string }>("select id from vendors where user_id = $1", [user.id]);

  if (!existing) {
    const parsed = create.safeParse(body);
    if (!parsed.success) return NextResponse.json({ error: "Dados inválidos. Confiram os campos." }, { status: 400 });
    const f = parsed.data;
    const row = await queryOne<{ id: string }>(
      `insert into vendors (user_id, name, cnpj, category, city, district, capacity_min, capacity_max, about, instagram, verification_refs, published)
       values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, true)
       on conflict (user_id) do nothing returning id`,
      [user.id, f.name, f.cnpj, f.category, f.city, f.district, f.capacityMin, f.capacityMax || 9999, f.about, f.instagram, f.refs || null],
    );
    if (!row) return NextResponse.json({ error: "Esta conta já tem uma vitrine." }, { status: 409 });
    await savePackages(row.id, f.packages);
    return NextResponse.json({ ok: true, id: row.id });
  }

  const parsed = patch.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Dados inválidos." }, { status: 400 });
  const p = parsed.data;
  if (p.about !== undefined || p.pricing !== undefined) {
    await query(
      "update vendors set about = coalesce($2, about), pricing = coalesce($3, pricing), updated_at = now() where id = $1",
      [existing.id, p.about ?? null, p.pricing ?? null],
    );
  }
  if (p.packages) await savePackages(existing.id, p.packages);
  if (p.blockedDates) {
    await query("delete from vendor_blocked_dates where vendor_id = $1", [existing.id]);
    if (p.blockedDates.length) {
      await query(
        "insert into vendor_blocked_dates (vendor_id, day) select $1, d::date from unnest($2::text[]) as d on conflict do nothing",
        [existing.id, p.blockedDates],
      );
    }
  }
  return NextResponse.json({ ok: true, id: existing.id });
}
