import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";
import { hasDatabase } from "@/lib/server/db";
import { hasAuthEnv } from "@/lib/auth/server";
import { currentTenant } from "@/lib/server/tenant";
import { loadPlanBundle, savePlanPatch, saveSchema } from "@/lib/server/plan";

const MAX_BODY = 1024 * 1024;
const fail = (error: string, status: number) => NextResponse.json({ error }, { status });

/** Plano do casal logado. 401 sem login e 404 sem casal: a tela usa então o plano do navegador. */
export async function GET() {
  if (!hasDatabase() || !hasAuthEnv()) return fail("Conta não configurada.", 503);
  const { user, tenant } = await currentTenant();
  if (!user) return fail("Entrem na conta primeiro.", 401);
  if (!tenant) return fail("Esta conta ainda não tem casal.", 404);
  const bundle = await loadPlanBundle(tenant.id);
  return NextResponse.json({ tenantId: tenant.id, ...bundle });
}

export async function PUT(request: Request) {
  if (!hasDatabase() || !hasAuthEnv()) return fail("Conta não configurada.", 503);
  const { user, tenant } = await currentTenant();
  if (!user) return fail("O login venceu.", 401);
  if (!tenant) return fail("Esta conta ainda não tem casal.", 404);

  const raw = await request.text();
  if (raw.length > MAX_BODY) return fail("O plano ficou grande demais para salvar.", 413);
  // O Postgres não guarda o caractere nulo, que aparece em planilhas corrompidas.
  if (raw.includes("\\u0000")) return fail("Algum texto tem um caractere que não dá para salvar.", 400);
  let body: unknown;
  try {
    body = JSON.parse(raw);
  } catch {
    return fail("Dados inválidos.", 400);
  }
  const parsed = saveSchema.safeParse(body);
  if (!parsed.success) return fail("Algum campo tem um valor que não dá para salvar.", 400);
  if (parsed.data.tenantId !== tenant.id) return fail("Outra conta entrou neste navegador.", 409);

  const { patch } = parsed.data;
  await savePlanPatch(tenant.id, patch);
  if (patch.wedding) {
    revalidatePath("/app", "layout");
    revalidatePath(`/s/${tenant.slug}`, "layout");
  }
  return NextResponse.json({ ok: true });
}
