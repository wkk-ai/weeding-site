import { NextResponse } from "next/server";
import { getUser } from "@/lib/auth/server";
import { query } from "@/lib/server/db";

export async function POST(request: Request) {
  const user = await getUser();
  if (!user) {
    return NextResponse.redirect(new URL("/login", request.url), 303);
  }

  const form = await request.formData();
  const pixKey = String(form.get("pix_key") ?? "").trim().slice(0, 140);

  await query("update tenants set pix_key = $1, updated_at = now() where user_id = $2", [
    pixKey || null,
    user.id,
  ]);

  return NextResponse.redirect(new URL("/app/financeiro", request.url), 303);
}
