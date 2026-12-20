import "server-only";
import { connection } from "next/server";
import { createNeonAuth } from "@neon/auth/next/server";

type NeonAuth = ReturnType<typeof createNeonAuth>;
let instance: NeonAuth | null = null;

export function hasAuthEnv() {
  return Boolean(
    process.env.NEON_AUTH_BASE_URL && (process.env.NEON_AUTH_COOKIE_SECRET?.length ?? 0) >= 32,
  );
}

/** Login do Neon Auth. Criado na primeira chamada para o build sem chaves não quebrar. */
export function auth(): NeonAuth {
  if (!instance) {
    instance = createNeonAuth({
      baseUrl: process.env.NEON_AUTH_BASE_URL!,
      cookies: { secret: process.env.NEON_AUTH_COOKIE_SECRET! },
    });
  }
  return instance;
}

export type SessionUser = { id: string; email: string; name: string };

/** Usuário logado nesta requisição, ou null. */
export async function getUser(): Promise<SessionUser | null> {
  await connection(); // sempre por requisição, nunca no build
  if (!hasAuthEnv()) return null;
  try {
    const { data } = await auth().getSession();
    const u = data?.user;
    return u ? { id: u.id, email: u.email, name: u.name } : null;
  } catch {
    return null;
  }
}
