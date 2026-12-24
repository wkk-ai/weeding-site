import Link from "next/link";
import { requireTenant } from "@/lib/server/tenant";
import { query, queryOne } from "@/lib/server/db";
import { PLANS } from "@/lib/constants";
import { coupleDisplayName, formatCurrency } from "@/lib/utils";
import { checklistItems } from "@/lib/checklist";
import { PublishButton } from "@/components/app/publish-button";
import { SharePanel } from "@/components/app/share-panel";
import { ExternalLink } from "lucide-react";
import type { SiteContent } from "@/lib/types";
import { AppHojeStrip } from "@/components/planning/app-hoje-strip";

export default async function AppDashboardPage({ searchParams }: { searchParams: Promise<{ capa?: string }> }) {
  const { capa } = await searchParams;
  const { tenant } = await requireTenant();

  const [site, counts, gifts] = await Promise.all([
    queryOne<{ content: SiteContent }>("select content from sites where tenant_id = $1", [tenant.id]),
    queryOne<{ total: number; confirmed: number }>(
      `select count(*)::int as total,
              count(*) filter (where rsvp_status = 'confirmed')::int as confirmed
         from guests where tenant_id = $1`,
      [tenant.id],
    ),
    query<{ funded_cents: number; price_cents: number }>(
      "select funded_cents, price_cents from gifts where tenant_id = $1",
      [tenant.id],
    ),
  ]);
  const guestCount = counts?.total ?? 0;
  const confirmedCount = counts?.confirmed ?? 0;

  const totalFunded = gifts?.reduce((s, g) => s + g.funded_cents, 0) ?? 0;
  const plan = PLANS[tenant.plan as keyof typeof PLANS];
  const content = (site?.content ?? null) as SiteContent | null;
  const checks = checklistItems({
    content,
    giftCount: gifts?.length ?? 0,
    pixKey: tenant.pix_key,
    partner1: tenant.partner1_name,
    partner2: tenant.partner2_name,
  });
  const ready = checks.every((c) => c.done);

  return (
    <div className="mx-auto max-w-4xl">
      <AppHojeStrip
        names={coupleDisplayName(tenant.partner1_name, tenant.partner2_name)}
        city=""
        weddingDate={tenant.wedding_date}
        confirmed={confirmedCount ?? 0}
        guests={guestCount ?? 0}
        funded={totalFunded}
      />

      {capa === "falhou" ? (
        <div className="mt-6 rounded-xl border border-wine/20 bg-cream p-4 text-sm text-wine/80">
          A foto de capa não foi salva. Escolham outra (JPG ou PNG) no{" "}
          <a href="/app/editor" className="font-semibold underline">
            editor do site
          </a>
          .
        </div>
      ) : null}

      <div className="mt-8 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-3xl text-wine">
            {coupleDisplayName(tenant.partner1_name, tenant.partner2_name)}
          </h1>
          <p className="mt-1 text-wine/70">Site, convidados e presentes do casamento.</p>
        </div>
        <div className="flex flex-wrap gap-3">
          <Link
            href="/app/preview"
            className="rounded-lg border border-wine/20 px-5 py-2.5 text-sm font-semibold text-wine"
          >
            Prévia
          </Link>
          <PublishButton tenantId={tenant.id} published={tenant.published} />
          {tenant.published && (
            <Link
              href={`/s/${tenant.slug}`}
              target="_blank"
              className="flex items-center gap-2 rounded-lg border border-wine/20 px-5 py-2.5 text-sm font-semibold text-wine"
            >
              <ExternalLink className="h-4 w-4" />
              Ver site
            </Link>
          )}
        </div>
      </div>

      <div className="mt-8 grid gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-wine/12 bg-white p-6">
          <p className="text-sm text-wine/60">Presenças confirmadas</p>
          <p className="mt-2 font-display text-3xl text-wine">
            {confirmedCount ?? 0}
            <span className="text-lg font-normal text-wine/50"> / {guestCount ?? 0}</span>
          </p>
        </div>
        <div className="rounded-xl border border-wine/12 bg-white p-6">
          <p className="text-sm text-wine/60">Presentes recebidos</p>
          <p className="mt-2 font-display text-3xl text-wine">
            {formatCurrency(totalFunded)}
          </p>
        </div>
        <div className="rounded-xl border border-wine/12 bg-white p-6">
          <p className="text-sm text-wine/60">Taxa da lista</p>
          <p className="mt-2 font-display text-3xl text-sage">{plan.giftFeePercent}%</p>
        </div>
      </div>

      <div className="mt-8 rounded-xl border border-wine/12 bg-white p-6">
        <h2 className="font-semibold text-wine">Antes de publicar</h2>
        <ul className="mt-4 space-y-2 text-sm">
          {checks.map((c) => (
            <li key={c.id} className={c.done ? "text-sage" : "text-wine/70"}>
              {c.done ? "✓" : "○"} {c.label}
            </li>
          ))}
        </ul>
        {!ready && (
          <p className="mt-3 text-xs text-wine/50">
            Dá para publicar assim, mas o site fica mais completo com foto, local e chave PIX.
          </p>
        )}
      </div>

      <div className="mt-8">
        <SharePanel
          slug={tenant.slug}
          names={coupleDisplayName(tenant.partner1_name, tenant.partner2_name)}
          published={tenant.published}
        />
      </div>
    </div>
  );
}
