import { queryOne } from "@/lib/server/db";
import type { SiteContent, Tenant } from "@/lib/types";
import { isTemplateId } from "@/lib/wedding-theme";

export async function loadPublishedSite(slug: string) {
  try {
    const tenant = await queryOne<Tenant>("select * from tenants where slug = $1 and published", [slug]);
    if (!tenant) return null;
    const site = await queryOne<{ template_id: string; theme_color: string; content: SiteContent }>(
      "select template_id, theme_color, content from sites where tenant_id = $1",
      [tenant.id],
    );
    const rawId = site?.template_id;
    return {
      tenant: tenant as Tenant,
      content: (site?.content ?? { gallery: [], padrinhos: [], timeline: [] }) as SiteContent,
      templateId: isTemplateId(rawId) ? rawId : "classic",
      themeColor: site?.theme_color ?? "#8b5a6b",
    };
  } catch {
    return null;
  }
}
