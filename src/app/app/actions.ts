"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireTenant } from "@/lib/server/tenant";
import { query, queryOne } from "@/lib/server/db";
import { PLANS, type PlanId } from "@/lib/constants";
import { isTemplateId } from "@/lib/wedding-theme";
import type { Gift, Guest, Site, Tenant } from "@/lib/types";

// Ações do painel do casal. Toda ação confere o login e só mexe no casal do usuário.

export async function getMyTenant(): Promise<Tenant> {
  return (await requireTenant()).tenant;
}

/* Editor do site */

export async function getEditorData() {
  const { tenant } = await requireTenant();
  const site = await queryOne<Site>("select * from sites where tenant_id = $1", [tenant.id]);
  return { tenant, site };
}

const editorSchema = z.object({
  partner1: z.string().trim().min(1).max(80),
  partner2: z.string().trim().min(1).max(80),
  weddingDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  sitePassword: z.string().max(80),
  templateId: z.string(),
  themeColor: z.string().regex(/^#[0-9a-fA-F]{3,8}$/),
  content: z.record(z.string(), z.unknown()),
});

export async function saveEditor(input: z.input<typeof editorSchema>) {
  const { tenant } = await requireTenant();
  const d = editorSchema.parse(input);
  await query(
    `update sites set template_id = $1, theme_color = $2, content = $3, updated_at = now()
      where tenant_id = $4`,
    [isTemplateId(d.templateId) ? d.templateId : "classic", d.themeColor, JSON.stringify(d.content), tenant.id],
  );
  await query(
    `update tenants set partner1_name = $1, partner2_name = $2, wedding_date = $3,
            site_password = $4, updated_at = now()
      where id = $5`,
    [d.partner1, d.partner2, d.weddingDate, d.sitePassword || null, tenant.id],
  );
  revalidatePath("/app", "layout");
  revalidatePath(`/s/${tenant.slug}`, "layout");
}

/* Presentes */

export async function listGifts() {
  const { tenant } = await requireTenant();
  return query<Gift>("select * from gifts where tenant_id = $1 order by sort_order, created_at", [tenant.id]);
}

const giftSchema = z.object({
  title: z.string().trim().min(1).max(120),
  description: z.string().trim().max(500).nullable(),
  priceCents: z.number().int().positive().max(100_000_000),
  photoUrl: z.string().url().nullable(),
});

export async function addGift(input: z.input<typeof giftSchema>) {
  const { tenant } = await requireTenant();
  const d = giftSchema.parse(input);
  await query(
    `insert into gifts (tenant_id, title, description, price_cents, photo_url, sort_order)
     values ($1, $2, $3, $4, $5,
       (select coalesce(max(sort_order) + 1, 0) from gifts where tenant_id = $1))`,
    [tenant.id, d.title, d.description || null, d.priceCents, d.photoUrl],
  );
}

export async function removeGift(id: string) {
  const { tenant } = await requireTenant();
  await query("delete from gifts where id = $1 and tenant_id = $2", [z.string().uuid().parse(id), tenant.id]);
}

/* Convidados */

export async function listGuests() {
  const { tenant } = await requireTenant();
  const guests = await query<Guest>(
    "select * from guests where tenant_id = $1 order by created_at desc",
    [tenant.id],
  );
  return { tenant, guests };
}

export async function importGuests(names: string[]) {
  const { tenant } = await requireTenant();
  const clean = names.map((n) => n.trim().slice(0, 120)).filter(Boolean).slice(0, 1000);
  if (!clean.length) return;
  await query(
    `insert into guests (tenant_id, name, rsvp_status, plus_one)
     select $1, unnest($2::text[]), 'pending', false`,
    [tenant.id, clean],
  );
}

export async function markGuest(id: string, status: Guest["rsvp_status"]) {
  const { tenant } = await requireTenant();
  const s = z.enum(["pending", "confirmed", "declined"]).parse(status);
  await query("update guests set rsvp_status = $1 where id = $2 and tenant_id = $3", [
    s,
    z.string().uuid().parse(id),
    tenant.id,
  ]);
}

/* Domínio e senha */

export async function saveDomain(input: { sitePassword: string; customDomain: string }) {
  const { tenant } = await requireTenant();
  const plan = PLANS[tenant.plan as PlanId];
  const password = input.sitePassword.trim().slice(0, 80);
  const domain = plan.customDomain
    ? input.customDomain.trim().toLowerCase().replace(/^https?:\/\//, "").replace(/\/.*$/, "").slice(0, 253)
    : tenant.custom_domain ?? "";
  await query(
    "update tenants set site_password = $1, custom_domain = $2, updated_at = now() where id = $3",
    [password || null, domain || null, tenant.id],
  );
}

/* Arquivo: cópia de tudo */

export async function exportArchive() {
  const { tenant } = await requireTenant();
  const [site, guests, gifts] = await Promise.all([
    queryOne<Site>("select * from sites where tenant_id = $1", [tenant.id]),
    query<Guest>("select * from guests where tenant_id = $1 order by created_at", [tenant.id]),
    query<Gift>("select * from gifts where tenant_id = $1 order by sort_order", [tenant.id]),
  ]);
  return { tenant, site, guests, gifts, exportedAt: new Date().toISOString() };
}

/* Plano: confirmação de demonstração enquanto o Asaas não está ligado */

export async function confirmDemoPlan(planId: PlanId) {
  const { tenant } = await requireTenant();
  if (process.env.ASAAS_API_KEY) {
    throw new Error("Com o pagamento ligado, o plano só muda depois que o PIX cai.");
  }
  if (!PLANS[planId] || PLANS[planId].price === 0) throw new Error("Plano inválido.");
  await query("update tenants set plan = $1, plan_paid_at = now(), updated_at = now() where id = $2", [
    planId,
    tenant.id,
  ]);
  revalidatePath("/app", "layout");
}


/** Abre a cobrança PIX real do plano no Asaas. O plano muda quando o webhook avisa que caiu. */
export async function createPlanPayment(planId: PlanId) {
  const { user, tenant } = await requireTenant();
  const plan = PLANS[planId];
  if (!plan || plan.price === 0) throw new Error("Plano inválido.");
  if (!process.env.ASAAS_API_KEY) return { demo: true as const };
  const { createCustomer, createPixPayment, getPixQrCode } = await import("@/lib/asaas");
  const customer = await createCustomer({
    name: `${tenant.partner1_name} e ${tenant.partner2_name}`,
    email: user.email,
  });
  const payment = await createPixPayment({
    customer: customer.id,
    value: plan.price,
    description: `Plano ${plan.name} - Nosso Casamento`,
    externalReference: `plan:${tenant.id}:${plan.id}`,
  });
  const pix = await getPixQrCode(payment.id);
  return { demo: false as const, pixCode: pix.payload };
}
