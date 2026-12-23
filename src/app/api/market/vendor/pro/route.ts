import { NextResponse } from "next/server";
import { z } from "zod";
import { getUser } from "@/lib/auth/server";
import { query, queryOne } from "@/lib/server/db";
import { cancelSubscription, createSubscription, hasAsaas, subscriptionPayments } from "@/lib/asaas";
import { PRO_PRICE } from "@/lib/marketplace";
import { asaasError, ensureCustomer, todayIso } from "@/lib/server/payments";

// Plano Pro do fornecedor: assinatura mensal no Asaas. O Pro só liga quando o webhook confirma o pagamento.
const schema = z.object({ action: z.enum(["subscribe", "cancel"]) });

export async function POST(request: Request) {
  const user = await getUser();
  if (!user) return NextResponse.json({ error: "Entre na sua conta primeiro." }, { status: 401 });
  if (!hasAsaas()) return NextResponse.json({ error: "A assinatura do Plano Pro ainda não foi ligada no site." }, { status: 503 });
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Pedido inválido." }, { status: 400 });
  const v = await queryOne<{ id: string; name: string; cnpj: string; pro_subscription_id: string | null }>(
    "select id, name, cnpj, pro_subscription_id from vendors where user_id = $1",
    [user.id],
  );
  if (!v) return NextResponse.json({ error: "Crie a vitrine primeiro." }, { status: 404 });

  try {
    if (parsed.data.action === "cancel") {
      if (v.pro_subscription_id) await cancelSubscription(v.pro_subscription_id);
      await query("update vendors set pro = false, pro_subscription_id = null, pro_until = null where id = $1", [v.id]);
      return NextResponse.json({ ok: true });
    }
    let subId = v.pro_subscription_id;
    if (!subId) {
      const customer = await ensureCustomer("vendor", v.id, { name: v.name, email: user.email, cpfCnpj: v.cnpj });
      const sub = await createSubscription({
        customer,
        billingType: "UNDEFINED", // quem paga escolhe Pix, boleto ou cartão na página do Asaas
        value: PRO_PRICE,
        nextDueDate: todayIso(),
        cycle: "MONTHLY",
        description: "Plano Pro do fornecedor - Nosso Casamento",
        externalReference: `pro:${v.id}`,
      });
      subId = sub.id;
      await query("update vendors set pro_subscription_id = $2 where id = $1", [v.id, subId]);
    }
    const list = await subscriptionPayments(subId);
    const open = list.data.find((p) => p.status === "PENDING" || p.status === "OVERDUE") ?? list.data[0];
    return NextResponse.json({ ok: true, url: open?.invoiceUrl ?? null });
  } catch (err) {
    return NextResponse.json({ error: asaasError(err) }, { status: 502 });
  }
}
