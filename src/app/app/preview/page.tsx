export const dynamic = "force-dynamic";

import { requireTenant } from "@/lib/server/tenant";
import { queryOne } from "@/lib/server/db";
import { WeddingSiteView } from "@/components/wedding/wedding-site";
import { publicTenant } from "@/lib/types";
import type { SiteContent, Tenant } from "@/lib/types";
import { defaultSiteContent } from "@/lib/utils";
import { isTemplateId } from "@/lib/wedding-theme";

export default async function PreviewPage() {
  const { tenant } = await requireTenant();
  const site = await queryOne<{ template_id: string; theme_color: string; content: SiteContent }>(
    "select template_id, theme_color, content from sites where tenant_id = $1",
    [tenant.id],
  );
  const rawId = site?.template_id;
  const content = {
    ...defaultSiteContent(),
    ...((site?.content ?? {}) as SiteContent),
  };

  return (
    <div className="-m-6">
      <p className="bg-wine px-4 py-2 text-center text-xs text-white">
        Prévia. Este ainda não é o link que vai para os convidados.
      </p>
      <WeddingSiteView
        tenant={publicTenant(tenant as Tenant)}
        templateId={isTemplateId(rawId) ? rawId : "classic"}
        themeColor={site?.theme_color ?? "#8b5a6b"}
        content={content}
        showBranding={false}
        siteBase="/app/preview"
      />
    </div>
  );
}
