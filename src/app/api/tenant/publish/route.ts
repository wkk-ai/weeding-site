import { NextResponse } from "next/server";
import { z } from "zod";
import { getUser } from "@/lib/auth/server";
import { query } from "@/lib/server/db";

const schema = z.object({
  tenantId: z.string().uuid(),
  published: z.boolean(),
});

export async function POST(request: Request) {
  const user = await getUser();
  if (!user) {
    return NextResponse.json({ error: "Entrem na conta para publicar." }, { status: 401 });
  }

  const parsed = schema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json({ error: "Pedido inválido." }, { status: 400 });
  }
  const { tenantId, published } = parsed.data;

  const updated = await query(
    "update tenants set published = $1, updated_at = now() where id = $2 and user_id = $3 returning id",
    [published, tenantId, user.id],
  );
  if (!updated.length) {
    return NextResponse.json({ error: "Site não encontrado." }, { status: 404 });
  }

  if (published) {
    await query("update sites set published_at = now() where tenant_id = $1", [tenantId]);
  }

  return NextResponse.json({ ok: true });
}
