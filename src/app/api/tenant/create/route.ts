import { NextResponse } from "next/server";
import { z } from "zod";
import { getUser } from "@/lib/auth/server";
import { query, queryOne } from "@/lib/server/db";
import { savePhoto } from "@/lib/server/storage";
import { slugify } from "@/lib/utils";
import { isTemplateId } from "@/lib/wedding-theme";

const schema = z.object({
  slug: z.string().min(2).max(48),
  partner1_name: z.string().trim().min(1).max(80),
  partner2_name: z.string().trim().min(1).max(80),
  wedding_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  template_id: z.string(),
  theme_color: z.string().regex(/^#[0-9a-fA-F]{3,8}$/),
  content: z.record(z.string(), z.unknown()),
});

// Cria o casal e o site logo depois do cadastro.
export async function POST(request: Request) {
  const user = await getUser();
  if (!user) return NextResponse.json({ error: "Entrem na conta para criar o site." }, { status: 401 });

  const form = await request.formData();
  const parsed = schema.safeParse(JSON.parse(String(form.get("data") ?? "{}")));
  if (!parsed.success || slugify(parsed.data.slug) !== parsed.data.slug) {
    return NextResponse.json({ error: "Confiram os dados do casal e tentem de novo." }, { status: 400 });
  }
  const d = parsed.data;

  const existing = await queryOne<{ id: string }>("select id from tenants where user_id = $1", [user.id]);
  if (existing) return NextResponse.json({ ok: true, tenantId: existing.id });

  const content = { ...d.content };
  const cover = form.get("cover");
  let coverFailed = false;
  if (cover instanceof File && cover.size > 0) {
    try {
      content.coverPhotoUrl = await savePhoto(user.id, cover);
    } catch (err) {
      // Segue sem a foto (dá para trocar no editor), mas deixa o motivo no log do servidor.
      console.error("Falha ao salvar a foto de capa no cadastro:", err);
      coverFailed = true;
    }
  }

  try {
    const [tenant] = await query<{ id: string }>(
      `insert into tenants (user_id, slug, partner1_name, partner2_name, wedding_date, plan)
       values ($1, $2, $3, $4, $5, 'free') returning id`,
      [user.id, d.slug, d.partner1_name, d.partner2_name, d.wedding_date],
    );
    await query(
      `insert into sites (tenant_id, template_id, theme_color, content) values ($1, $2, $3, $4)`,
      [tenant.id, isTemplateId(d.template_id) ? d.template_id : "classic", d.theme_color, JSON.stringify(content)],
    );
    return NextResponse.json({ ok: true, tenantId: tenant.id, coverFailed });
  } catch (err) {
    if ((err as { code?: string }).code === "23505") {
      return NextResponse.json({ error: "Este endereço já está em uso. Escolham outro." }, { status: 409 });
    }
    throw err;
  }
}
