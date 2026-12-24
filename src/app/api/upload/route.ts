import { NextResponse } from "next/server";
import { getUser } from "@/lib/auth/server";
import { savePhoto } from "@/lib/server/storage";

export async function POST(request: Request) {
  const user = await getUser();
  if (!user) return NextResponse.json({ error: "Entrem na conta para enviar fotos." }, { status: 401 });
  const file = (await request.formData()).get("file");
  if (!(file instanceof File)) return NextResponse.json({ error: "Nenhuma foto enviada." }, { status: 400 });
  try {
    return NextResponse.json({ url: await savePhoto(user.id, file) });
  } catch (err) {
    console.error("Falha ao salvar foto:", err);
    return NextResponse.json({ error: (err as Error).message }, { status: 400 });
  }
}
