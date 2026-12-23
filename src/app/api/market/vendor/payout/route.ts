import { NextResponse } from "next/server";
import { z } from "zod";
import { getUser } from "@/lib/auth/server";
import { query, queryOne } from "@/lib/server/db";
import { createSubaccount, hasAsaas } from "@/lib/asaas";
import { asaasError, onlyDigits } from "@/lib/server/payments";

// Fornecedor liga a conta onde recebe as parcelas: uma subconta no Asaas.
// O Asaas manda um e-mail para o fornecedor criar senha e enviar documentos antes de liberar saques.
const schema = z.object({
  email: z.string().trim().email(),
  mobilePhone: z.string().transform(onlyDigits).pipe(z.string().min(10).max(11)),
  incomeValue: z.number().positive().max(1_000_000_000),
  companyType: z.enum(["MEI", "LIMITED", "INDIVIDUAL", "ASSOCIATION"]),
  postalCode: z.string().transform(onlyDigits).pipe(z.string().length(8)),
  address: z.string().trim().min(2).max(200),
  addressNumber: z.string().trim().min(1).max(20),
  province: z.string().trim().min(2).max(120),
});

export async function POST(request: Request) {
  const user = await getUser();
  if (!user) return NextResponse.json({ error: "Entre na sua conta primeiro." }, { status: 401 });
  if (!hasAsaas()) return NextResponse.json({ error: "Os pagamentos ainda não foram ligados no site." }, { status: 503 });
  const vendor = await queryOne<{ id: string; name: string; cnpj: string; asaas_wallet_id: string | null }>(
    "select id, name, cnpj, asaas_wallet_id from vendors where user_id = $1",
    [user.id],
  );
  if (!vendor) return NextResponse.json({ error: "Crie a vitrine primeiro." }, { status: 404 });
  if (vendor.asaas_wallet_id) return NextResponse.json({ error: "A conta de recebimento já está ligada." }, { status: 409 });
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Confira os dados da conta." }, { status: 400 });
  try {
    const acc = await createSubaccount({ name: vendor.name, cpfCnpj: vendor.cnpj, ...parsed.data });
    await query("update vendors set asaas_wallet_id = $2, updated_at = now() where id = $1", [vendor.id, acc.walletId]);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json({ error: asaasError(err) }, { status: 502 });
  }
}
