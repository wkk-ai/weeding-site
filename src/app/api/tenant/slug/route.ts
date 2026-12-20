import { NextResponse } from "next/server";
import { queryOne } from "@/lib/server/db";
import { slugify } from "@/lib/utils";

export async function GET(request: Request) {
  const raw = new URL(request.url).searchParams.get("slug") ?? "";
  const slug = slugify(raw);
  if (!slug || slug !== raw) return NextResponse.json({ available: false });
  const taken = await queryOne("select 1 from tenants where slug = $1", [slug]);
  return NextResponse.json({ available: !taken });
}
