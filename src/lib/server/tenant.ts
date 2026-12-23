import "server-only";
import { redirect } from "next/navigation";
import { getUser, type SessionUser } from "@/lib/auth/server";
import { queryOne } from "@/lib/server/db";
import type { Tenant } from "@/lib/types";

/** Casal do usuário logado. Sem login vai para /login; sem casal, para /signup. */
export async function requireTenant(): Promise<{ user: SessionUser; tenant: Tenant }> {
  const user = await getUser();
  if (!user) redirect("/login");
  const tenant = await queryOne<Tenant>("select * from tenants where user_id = $1", [user.id]);
  if (!tenant) {
    // Conta de fornecedor sem site de casal vai para o painel do fornecedor.
    const vendor = await queryOne("select 1 from vendors where user_id = $1", [user.id]);
    redirect(vendor ? "/painel-fornecedor" : "/signup");
  }
  return { user, tenant };
}

/** Igual, mas sem redirecionar: para rotas de API. */
export async function currentTenant() {
  const user = await getUser();
  if (!user) return { user: null, tenant: null };
  const tenant = await queryOne<Tenant>("select * from tenants where user_id = $1", [user.id]);
  return { user, tenant };
}
