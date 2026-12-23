import { NextResponse } from "next/server";
import { z } from "zod";
import { getUser } from "@/lib/auth/server";
import { query, queryOne } from "@/lib/server/db";
import { createSplitPayment, getPixQrCode, hasAsaas, type AsaasBilling } from "@/lib/asaas";
import { COMMISSION, payFee } from "@/lib/marketplace";
import { threadParty } from "@/lib/server/market";
import { asaasError, ensureCustomer, onlyDigits, todayIso } from "@/lib/server/payments";

// Casal paga uma parcela de contrato. O Asaas divide na hora: a parte do fornecedor vai para a subconta dele,
// a comissão fica com a plataforma. A parcela só vira "paga" quando o webhook do Asaas confirma.
const schema = z.object({
  threadId: z.string().uuid(),
  n: z.number().int().min(0),
  method: z.enum(["pix", "boleto", "cartao"]),
  cpf: z.string().transform(onlyDigits).pipe(z.string().regex(/^(\d{11}|\d{14})$/)),
});

const BILLING: Record<"pix" | "boleto" | "cartao", AsaasBilling> = { pix: "PIX", boleto: "BOLETO", cartao: "CREDIT_CARD" };

export async function POST(request: Request) {
  const user = await getUser();
  if (!user) return NextResponse.json({ error: "Entrem na conta primeiro." }, { status: 401 });
  if (!hasAsaas()) return NextResponse.json({ error: "Os pagamentos ainda não foram ligados no site." }, { status: 503 });
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Confiram o CPF e a forma de pagamento." }, { status: 400 });
  const f = parsed.data;
  const party = await threadParty(f.threadId, user.id);
  if (!party || party.role !== "casal") return NextResponse.json({ error: "Pedido não encontrado." }, { status: 404 });

  const row = await queryOne<{
    inst_id: string;
    amount_cents: number;
    due_date: string;
    status: string;
    pay_url: string | null;
    pix_payload: string | null;
    method: string | null;
    signed: boolean;
    wallet: string | null;
    vendor_name: string;
  }>(
    `select i.id as inst_id, i.amount_cents, i.due_date, i.status, i.pay_url, i.pix_payload, i.method,
            (c.signed_couple_at is not null and c.signed_vendor_at is not null) as signed,
            v.asaas_wallet_id as wallet, v.name as vendor_name
       from contract_installments i
       join contracts c on c.id = i.contract_id
       join quote_threads q on q.id = c.thread_id
       join vendors v on v.id = q.vendor_id
      where q.id = $1 and i.n = $2`,
    [f.threadId, f.n],
  );
  if (!row) return NextResponse.json({ error: "Parcela não encontrada." }, { status: 404 });
  if (!row.signed) return NextResponse.json({ error: "O contrato precisa estar assinado pelos dois lados." }, { status: 400 });
  if (row.status === "paga") return NextResponse.json({ error: "Esta parcela já foi paga." }, { status: 409 });
  if (!row.wallet) return NextResponse.json({ error: `${row.vendor_name} ainda não ligou a conta de recebimento.` }, { status: 409 });
  // Cobrança já criada com o mesmo meio: devolve a mesma, para não cobrar duas vezes.
  if (row.pay_url && row.method === f.method) {
    return NextResponse.json({ ok: true, url: row.pay_url, pixCode: row.pix_payload });
  }
  if (row.pay_url) {
    return NextResponse.json(
      { error: "Já existe uma cobrança aberta para esta parcela. Usem o link dela.", url: row.pay_url, pixCode: row.pix_payload },
      { status: 409 },
    );
  }

  const amount = row.amount_cents / 100;
  const tenant = await queryOne<{ id: string; p1: string; p2: string }>(
    "select t.id, t.partner1_name as p1, t.partner2_name as p2 from tenants t join quote_threads q on q.tenant_id = t.id where q.id = $1",
    [f.threadId],
  );
  try {
    const customer = await ensureCustomer("tenant", tenant!.id, { name: `${tenant!.p1} e ${tenant!.p2}`, email: user.email, cpfCnpj: f.cpf });
    const today = todayIso();
    const payment = await createSplitPayment({
      customer,
      billingType: BILLING[f.method],
      // A taxa do meio de pagamento é mostrada separada e paga por quem paga a parcela.
      value: Math.round((amount + payFee(f.method, amount)) * 100) / 100,
      dueDate: row.due_date > today ? row.due_date : today,
      description: `${f.n === 0 ? "Sinal" : `Parcela ${f.n}`} do contrato com ${row.vendor_name} - Nosso Casamento`,
      externalReference: `inst:${row.inst_id}`,
      split: [{ walletId: row.wallet, fixedValue: Math.round(amount * (1 - COMMISSION) * 100) / 100 }],
    });
    const pixCode = f.method === "pix" ? (await getPixQrCode(payment.id)).payload : null;
    await query(
      "update contract_installments set asaas_payment_id = $2, method = $3, pay_url = $4, pix_payload = $5 where id = $1",
      [row.inst_id, payment.id, f.method, payment.invoiceUrl ?? null, pixCode],
    );
    return NextResponse.json({ ok: true, url: payment.invoiceUrl ?? null, pixCode });
  } catch (err) {
    return NextResponse.json({ error: asaasError(err) }, { status: 502 });
  }
}
