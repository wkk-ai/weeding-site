import "server-only";
import { neon, types } from "@neondatabase/serverless";

// Datas voltam como texto ("2027-10-16") e horários em ISO, igual ao Supabase;
// bigint e numeric, como número. Os parsers do driver são globais.
const toIso = (v: string) => new Date(v.replace(" ", "T").replace(/([+-]\d\d)$/, "$1:00")).toISOString();
types.setTypeParser(1082, (v: string) => v); // date
types.setTypeParser(1083, (v: string) => v); // time
types.setTypeParser(1114, (v: string) => toIso(v + "Z")); // timestamp (sem fuso, tratado como UTC)
types.setTypeParser(1184, toIso); // timestamptz
types.setTypeParser(20, Number); // bigint
types.setTypeParser(1700, Number); // numeric

let client: ReturnType<typeof neon> | null = null;

/** Conexão com o banco Neon. Só roda no servidor. */
export function db() {
  if (!client) {
    const url = process.env.DATABASE_URL;
    if (!url) throw new Error("DATABASE_URL não configurada");
    client = neon(url);
  }
  return client;
}

/** Roda uma consulta com parâmetros ($1, $2…) e devolve as linhas. */
export async function query<T = Record<string, unknown>>(text: string, params: unknown[] = []) {
  return (await db().query(text, params)) as T[];
}

export async function queryOne<T = Record<string, unknown>>(text: string, params: unknown[] = []) {
  const rows = await query<T>(text, params);
  return rows[0] ?? null;
}

export function hasDatabase() {
  return Boolean(process.env.DATABASE_URL);
}
