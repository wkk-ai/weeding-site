import { NextResponse } from "next/server";
import { hasDatabase, query, queryOne } from "@/lib/server/db";
import type { Gift, Tenant } from "@/lib/types";
import { PLANS } from "@/lib/constants";
import {
  createPixPayment,
  createCardPayment,
  createCustomer,
  getPixQrCode,
  calculatePlatformFeeCents,
  estimateProcessingFeeCents,
} from "@/lib/asaas";
import { z } from "zod";
import { CARD_SURCHARGE_PERCENT } from "@/lib/constants";

const schema = z.object({
  slug: z.string(),
  giftId: z.string().uuid(),
  name: z.string().min(2),
  email: z.string().email().optional().or(z.literal("")),
  method: z.enum(["pix", "card"]),
  message: z.string().optional(),
});

export async function POST(request: Request) {
  const body = await request.json();
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Dados inválidos" }, { status: 400 });
  }

  const { slug, giftId, name, email, method } = parsed.data;

  if (!hasDatabase()) {
    return NextResponse.json(
      { error: "Serviço de pagamento não configurado" },
      { status: 503 },
    );
  }

  const tenant = await queryOne<Tenant>("select * from tenants where slug = $1 and published", [slug]);

  if (!tenant) {
    return NextResponse.json({ error: "Site não encontrado" }, { status: 404 });
  }

  const gift = await queryOne<Gift>("select * from gifts where id = $1 and tenant_id = $2", [
    giftId,
    tenant.id,
  ]);

  if (!gift || gift.status !== "active") {
    return NextResponse.json({ error: "Presente indisponível" }, { status: 400 });
  }

  const plan = PLANS[tenant.plan as keyof typeof PLANS];
  const amountCents =
    gift.price_cents -
    gift.funded_cents +
    (method === "card"
      ? Math.round(gift.price_cents * (CARD_SURCHARGE_PERCENT / 100))
      : 0);

  const platformFee = calculatePlatformFeeCents(amountCents, plan.giftFeePercent);
  const processingFee = estimateProcessingFeeCents(amountCents, method);
  const amountReais = amountCents / 100;

  const [transaction] = await query<{ id: string }>(
    `insert into transactions (tenant_id, gift_id, guest_name, guest_email, amount_cents,
       platform_fee_cents, processing_fee_cents, payment_method, status, message)
     values ($1, $2, $3, $4, $5, $6, $7, $8, 'pending', $9) returning id`,
    [
      tenant.id,
      giftId,
      name,
      email || null,
      amountCents,
      platformFee,
      processingFee,
      method,
      parsed.data.message || null,
    ],
  );

  if (!transaction) {
    return NextResponse.json({ error: "Erro ao criar transação" }, { status: 500 });
  }

  if (!process.env.ASAAS_API_KEY) {
    return NextResponse.json({
      demo: true,
      message: "Modo de demonstração: configure ASAAS_API_KEY para receber pagamentos reais",
      transactionId: transaction.id,
      pixCopiaECola: "00020126580014BR.GOV.BCB.PIX0136demo@nossocasamento.com.br",
    });
  }

  try {
    const customer = await createCustomer({
      name,
      email: email || undefined,
    });

    const description = `Presente: ${gift.title}`;
    const externalReference = transaction.id;

    const payment =
      method === "pix"
        ? await createPixPayment({
            customer: customer.id,
            value: amountReais,
            description,
            externalReference,
          })
        : await createCardPayment({
            customer: customer.id,
            value: amountReais,
            description,
            externalReference,
          });

    await query("update transactions set asaas_payment_id = $1 where id = $2", [
      payment.id,
      transaction.id,
    ]);

    const pix = method === "pix" ? await getPixQrCode(payment.id) : null;

    return NextResponse.json({
      pixCopiaECola: pix?.payload,
      invoiceUrl: payment.invoiceUrl,
      paymentId: payment.id,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Payment error";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
