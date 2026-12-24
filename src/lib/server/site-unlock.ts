import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";

// Senha do site do casal conferida só no servidor. O navegador guarda um cookie assinado,
// nunca a senha. Se o casal trocar a senha, os cookies antigos param de valer.

function secret() {
  const s = process.env.SITE_UNLOCK_SECRET ?? process.env.NEON_AUTH_COOKIE_SECRET;
  if (!s) throw new Error("SITE_UNLOCK_SECRET não configurado");
  return s;
}

export function unlockCookieName(slug: string) {
  return `nc_site_${slug}`;
}

export function unlockToken(slug: string, password: string) {
  return createHmac("sha256", secret()).update(`${slug}:${password}`).digest("base64url");
}

export function sameText(a: string, b: string) {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}
