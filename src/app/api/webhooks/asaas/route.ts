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

  if (event !== "PAYMENT_RECEIVED" && event !== "PAYMENT_CONFIRMED") {
    return NextResponse.json({ ok: true });
  }

  const externalRef = payment?.externalReference;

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
