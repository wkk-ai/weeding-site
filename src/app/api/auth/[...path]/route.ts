import { auth } from "@/lib/auth/server";

type Ctx = { params: Promise<{ path: string[] }> };

// Encaminha as chamadas de login do navegador para o Neon Auth.
export async function GET(request: Request, ctx: Ctx) {
  return auth().handler().GET(request, ctx);
}
export async function POST(request: Request, ctx: Ctx) {
  return auth().handler().POST(request, ctx);
}
