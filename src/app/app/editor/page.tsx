"use client";

import { useEffect, useState } from "react";
import { getEditorData, saveEditor } from "@/app/app/actions";
import { defaultSiteContent } from "@/lib/utils";
import { uploadWeddingPhoto } from "@/lib/upload";
import { BuilderShell, type BuilderState } from "@/components/builder/builder-shell";
import type { SiteContent } from "@/lib/types";
import { palettesFor, isTemplateId } from "@/lib/wedding-theme";

export default function EditorPage() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [siteId, setSiteId] = useState("");
  const [tenantId, setTenantId] = useState("");
  const [published, setPublished] = useState(false);
  const [state, setState] = useState<BuilderState | null>(null);
  const [status, setStatus] = useState("");

  useEffect(() => {
    async function load() {
      const { tenant, site } = await getEditorData();
      setTenantId(tenant.id);
      setPublished(tenant.published);
      if (site) {
        setSiteId(site.id);
        const c = site.content as SiteContent;
        const templateId = isTemplateId(site.template_id) ? site.template_id : "classic";
        const palettes = palettesFor(templateId);
        setState({
          partner1: tenant.partner1_name,
          partner2: tenant.partner2_name,
          weddingDate: tenant.wedding_date,
          slug: tenant.slug,
          templateId,
          themeColor: site.theme_color,
          paletteId: palettes.find((p) => p.color === site.theme_color)?.id ?? palettes[0].id,
          sitePassword: tenant.site_password ?? "",
          content: {
            ...defaultSiteContent(),
            ...c,
            gallery: c.gallery ?? [],
            padrinhos: c.padrinhos ?? [],
            timeline: c.timeline ?? [],
          },
        });
      }
      setLoading(false);
    }
    load();
  }, []);

  async function save() {
    if (!state || !siteId || !tenantId) return;
    setSaving(true);
    try {
      await saveEditor({
        partner1: state.partner1,
        partner2: state.partner2,
        weddingDate: state.weddingDate,
        sitePassword: state.sitePassword ?? "",
        templateId: state.templateId,
        themeColor: state.themeColor,
        content: state.content as unknown as Record<string, unknown>,
      });
      setStatus("Salvo");
    } catch {
      setStatus("Não foi possível salvar. Confiram os nomes e a data e tentem de novo.");
    }
    setSaving(false);
    setTimeout(() => setStatus(""), 2000);
  }

  if (loading || !state) {
    return <p className="text-wine/60">Carregando o editor…</p>;
  }

  return (
    <div className="-m-6">
      <BuilderShell
        mode="account"
        state={state}
        onChange={setState}
        onSave={save}
        saving={saving}
        status={status || (saving ? "Salvando…" : "Salvo")}
        published={published}
        onUpload={uploadWeddingPhoto}
      />
    </div>
  );
}
