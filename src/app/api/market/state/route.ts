import { NextResponse } from "next/server";
import { hasDatabase, queryOne } from "@/lib/server/db";
import { hasAuthEnv } from "@/lib/auth/server";
import { currentTenant } from "@/lib/server/tenant";
import { loadThreads, loadVendors } from "@/lib/server/market";
import { hasAsaas } from "@/lib/asaas";

// Tudo que as telas do marketplace precisam do banco: fornecedores publicados,
// a vitrine de quem está logado e os pedidos em que a pessoa é casal ou fornecedor.
export async function GET() {
  if (!hasDatabase() || !hasAuthEnv()) return NextResponse.json({ ok: false }, { status: 503 });
  const { user, tenant } = await currentTenant();
  const [published, mine] = await Promise.all([
    loadVendors("published"),
    user ? loadVendors({ userId: user.id }) : Promise.resolve([]),
  ]);
  const myVendor = mine[0] ?? null;
  const threads = user ? await loadThreads({ tenantId: tenant?.id ?? null, vendorIds: myVendor ? [myVendor.id] : [] }) : [];
  // Fornecedores de pedidos antigos que saíram da vitrine continuam aparecendo no pedido.
  const known = new Set([...published, ...mine].map((v) => v.id));
  const missing = [...new Set(threads.map((t) => t.vendorId).filter((id) => !known.has(id)))];
  const extra = missing.length ? await loadVendors({ ids: missing }) : [];
  const vendors = [...published.filter((v) => v.id !== myVendor?.id), ...mine, ...extra];
  const verification = myVendor
    ? await queryOne<{ refs: string | null }>("select verification_refs as refs from vendors where id = $1", [myVendor.id])
    : null;
  return NextResponse.json({
    ok: true,
    user: user ? { email: user.email, name: user.name } : null,
    couple: tenant ? { names: `${tenant.partner1_name} e ${tenant.partner2_name}`, date: tenant.wedding_date ?? "" } : null,
    myVendorId: myVendor?.id ?? null,
    verificationSent: Boolean(verification?.refs),
    // Pagamentos reais só quando a chave do Asaas está configurada no servidor.
    payments: hasAsaas(),
    vendors,
    threads,
  });
}
