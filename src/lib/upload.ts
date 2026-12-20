import { shrinkImage } from "@/lib/image";

/** Envia uma foto do casal e devolve o endereço público dela. */
export async function uploadWeddingPhoto(file: File) {
  const form = new FormData();
  form.append("file", await shrinkImage(file));
  const res = await fetch("/api/upload", { method: "POST", body: form });
  const body = await res.json().catch(() => null);
  if (!res.ok || !body?.url) throw new Error(body?.error ?? "Não foi possível enviar a foto.");
  return body.url as string;
}
