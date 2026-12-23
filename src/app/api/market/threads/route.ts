import { NextResponse } from "next/server";
import { z } from "zod";
import { currentTenant } from "@/lib/server/tenant";
import { query, queryOne } from "@/lib/server/db";
import { addMessage, cents, money } from "@/lib/server/market";
import { cityOf } from "@/lib/marketplace";

// Casal pede orçamento a um fornecedor de verdade.
const schema = z.object({
  vendorId: z.string().uuid(),
  guests: z.number().int().min(1).max(100_000),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).or(z.literal("")),
  budget: z.number().min(0).max(100_000_000).default(0),
  style: z.string().trim().max(300).default(""),
  packageName: z.string().trim().max(120).default(""),
  message: z.string().trim().max(4000).default(""),
});

export async function POST(request: Request) {
  const { user, tenant } = await currentTenant();
  if (!user) return NextResponse.json({ error: "Entrem na conta do casal para pedir orçamento." }, { status: 401 });
  if (!tenant) return NextResponse.json({ error: "Criem o site do casal primeiro para pedir orçamento.", needTenant: true }, { status: 403 });
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Dados inválidos." }, { status: 400 });
  const f = parsed.data;

  const vendor = await queryOne<{ id: string; user_id: string; city: string }>(
    "select id, user_id, city from vendors where id = $1 and published",
    [f.vendorId],
  );
  if (!vendor) return NextResponse.json({ error: "Fornecedor não encontrado." }, { status: 404 });
  if (vendor.user_id === user.id) return NextResponse.json({ error: "Esta vitrine é de vocês mesmos." }, { status: 400 });
  if (f.date) {
    const busy = await queryOne("select 1 from vendor_blocked_dates where vendor_id = $1 and day = $2", [vendor.id, f.date]);
    if (busy) return NextResponse.json({ error: "Este fornecedor já tem compromisso nesta data." }, { status: 409 });
  }
  const open = await queryOne<{ id: string }>(
    "select id from quote_threads where tenant_id = $1 and vendor_id = $2 and status <> 'recusado'",
    [tenant.id, vendor.id],
  );
  if (open) return NextResponse.json({ ok: true, id: open.id });

  const [t] = await query<{ id: string }>(
    `insert into quote_threads (tenant_id, vendor_id, guests, wedding_date, budget_cents, style)
     values ($1, $2, $3, $4, $5, $6) returning id`,
    [tenant.id, vendor.id, f.guests, f.date || null, f.budget ? cents(f.budget) : null, f.style || null],
  );
  const summary = [
    `Pedido de orçamento: ${f.guests} convidados`,
    f.date ? f.date.split("-").reverse().join("/") : "data a definir",
    cityOf(vendor.city).label,
    f.packageName ? `pacote "${f.packageName}"` : "",
    f.budget ? `orçamento da categoria ${money(f.budget)}` : "",
    f.style ? `estilo: ${f.style}` : "",
  ].filter(Boolean);
  await addMessage(t.id, "sistema", `${summary.join(", ")}.`);
  if (f.message) await addMessage(t.id, "casal", f.message);
  return NextResponse.json({ ok: true, id: t.id });
}
