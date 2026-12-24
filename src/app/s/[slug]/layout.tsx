export const dynamic = "force-dynamic";

import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { SiteLockForm } from "@/components/wedding/site-lock-form";
import { loadPublishedSite } from "@/lib/load-site";
import { sameText, unlockCookieName, unlockToken } from "@/lib/server/site-unlock";

export default async function PublicSiteLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const data = await loadPublishedSite(slug);
  if (!data) notFound();

  const password = data.tenant.site_password;
  if (password) {
    // Sem o cookie certo, o servidor nem manda o conteúdo do site: só a tela de senha.
    const cookie = (await cookies()).get(unlockCookieName(slug))?.value ?? "";
    if (!sameText(cookie, unlockToken(slug, password))) return <SiteLockForm slug={slug} />;
  }
  return children;
}
