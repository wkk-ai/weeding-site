import { NextResponse } from "next/server";
import { z } from "zod";
import { queryOne } from "@/lib/server/db";
import { sameText, unlockCookieName, unlockToken } from "@/lib/server/site-unlock";

const schema = z.object({ slug: z.string().min(1).max(64), password: z.string().min(1).max(200) });

export async function POST(request: Request) {
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Escreve a senha." }, { status: 400 });
  const { slug, password } = parsed.data;
  const row = await queryOne<{ site_password: string | null }>(
    "select site_password from tenants where slug = $1 and published",
    [slug],
  );
  if (!row?.site_password || !sameText(password.trim(), row.site_password)) {
    // Pequena espera para atrapalhar quem tenta adivinhar a senha em sequência.
    await new Promise((r) => setTimeout(r, 600));
    return NextResponse.json({ error: "Senha incorreta" }, { status: 401 });
  }
  const res = NextResponse.json({ ok: true });
  res.cookies.set(unlockCookieName(slug), unlockToken(slug, row.site_password), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: `/s/${slug}`,
    maxAge: 60 * 60 * 24 * 30,
  });
  return res;
}
