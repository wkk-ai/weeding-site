import { NextResponse } from "next/server";
import { hasDatabase, queryOne } from "@/lib/server/db";
import { PLANS } from "@/lib/constants";

const UUID = /^[0-9a-f-]{36}$/i;

export async function GET(
  request: Request,
  { params }: { params: Promise<{ giftId: string }> },
) {
  const { giftId } = await params;
  const slug = new URL(request.url).searchParams.get("slug");

  if (!slug) {
    return NextResponse.json({ error: "Missing slug" }, { status: 400 });
  }
  if (!hasDatabase()) {
    return NextResponse.json({ error: "Not configured" }, { status: 503 });
  }
  if (!UUID.test(giftId)) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const row = await queryOne<{
    title: string;
    price_cents: number;
    funded_cents: number;
    photo_url: string | null;
    plan: string;
  }>(
    `select g.title, g.price_cents, g.funded_cents, g.photo_url, t.plan
       from gifts g join tenants t on t.id = g.tenant_id
      where g.id = $1 and t.slug = $2 and t.published and g.status <> 'hidden'`,
    [giftId, slug],
  );

  if (!row) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const plan = PLANS[row.plan as keyof typeof PLANS];

  return NextResponse.json({
    title: row.title,
    price_cents: row.price_cents - row.funded_cents,
    fee_percent: plan.giftFeePercent,
    photo_url: row.photo_url ?? null,
  });
}
