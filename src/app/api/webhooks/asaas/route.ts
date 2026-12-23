import { NextResponse } from "next/server";
import { query } from "@/lib/server/db";
export async function POST(request: Request) {
  const token = request.headers.get("asaas-access-token");
  if (!process.env.ASAAS_WEBHOOK_TOKEN || token !== process.env.ASAAS_WEBHOOK_TOKEN) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json();
  const event = body.event as string;
  const payment = body.payment;

  const externalRef = payment?.externalReference;

  // Plano Pro do fornecedor: cobranças geradas pela assinatura trazem o id dela em payment.subscription.
  const subscription = typeof payment?.subscription === "string" ? payment.subscription : null;
  if (subscription) {
    if (event === "PAYMENT_RECEIVED" || event === "PAYMENT_CONFIRMED") {
      await query(
        "update vendors set pro = true, pro_until = now() + interval '35 days' where pro_subscription_id = $1",
        [subscription],
      );
    } else if (event === "PAYMENT_OVERDUE" || event === "PAYMENT_REFUNDED") {
      await query("update vendors set pro = false where pro_subscription_id = $1", [subscription]);
    }
    return NextResponse.json({ ok: true });
  }

  // Parcela de contrato com fornecedor: "inst:<id da parcela>".
  const instRef = typeof externalRef === "string" ? /^inst:([0-9a-f-]{36})$/i.exec(externalRef) : null;
  if (instRef) {
    if (event === "PAYMENT_RECEIVED" || event === "PAYMENT_CONFIRMED") {
      await query(
        "update contract_installments set status = 'paga', paid_at = coalesce(paid_at, now()) where id = $1 and status <> 'paga'",
        [instRef[1]],
      );
    } else if (event === "PAYMENT_REFUNDED") {
      await query("update contract_installments set status = 'estornada' where id = $1", [instRef[1]]);
    } else if (event === "PAYMENT_DELETED") {
      // Cobrança apagada no Asaas: libera a parcela para gerar outra.
      await query(
        "update contract_installments set asaas_payment_id = null, pay_url = null, pix_payload = null where id = $1 and status <> 'paga'",
        [instRef[1]],
      );
    }
    return NextResponse.json({ ok: true });
  }

  if (event !== "PAYMENT_RECEIVED" && event !== "PAYMENT_CONFIRMED") {
    return NextResponse.json({ ok: true });
  }

  // Pagamento de plano: "plan:<id do casal>:<plano>".
  const planRef = typeof externalRef === "string" ? /^plan:([0-9a-f-]{36}):(essential|complete)$/i.exec(externalRef) : null;
  if (planRef) {
    await query(
      "update tenants set plan = $1, plan_paid_at = now(), updated_at = now() where id = $2",
      [planRef[2], planRef[1]],
    );
    return NextResponse.json({ ok: true });
  }

  if (typeof externalRef !== "string" || !/^[0-9a-f-]{36}$/i.test(externalRef)) {
    return NextResponse.json({ ok: true });
  }

  // Marca como pago só uma vez (o Asaas pode mandar o mesmo aviso duas vezes).
  const [transaction] = await query<{ gift_id: string | null; amount_cents: number }>(
    `update transactions set status = 'confirmed'
      where id = $1 and status <> 'confirmed'
      returning gift_id, amount_cents`,
    [externalRef],
  );

  if (transaction?.gift_id) {
    await query(
      `update gifts
          set funded_cents = funded_cents + $1,
              status = case when funded_cents + $1 >= price_cents then 'funded'::gift_status else status end
        where id = $2`,
      [transaction.amount_cents, transaction.gift_id],
    );
  }

  return NextResponse.json({ ok: true });
}
