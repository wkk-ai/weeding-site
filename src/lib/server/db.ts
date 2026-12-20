import "server-only";
import { neon, types, type CustomTypesConfig } from "@neondatabase/serverless";

// Datas e horários voltam como texto (igual ao Supabase); bigint e numeric, como número.
const TEXT = (v: string) => v;
const OVERRIDES: Record<number, (v: string) => unknown> = {
  1082: TEXT, // date
  1114: TEXT, // timestamp
  1184: TEXT, // timestamptz
  1083: TEXT, // time
  20: Number, // bigint
  1700: Number, // numeric
};
const typeParsers: CustomTypesConfig = {
  getTypeParser: (id, format) =>
    OVERRIDES[id as number] ?? types.getTypeParser(id as number, format as "text" | "binary"),
};

let client: ReturnType<typeof neon> | null = null;

/** Conexão com o banco Neon. Só roda no servidor. */
export function db() {
  if (!client) {
    const url = process.env.DATABASE_URL;
    if (!url) throw new Error("DATABASE_URL não configurada");
    client = neon(url, { types: typeParsers });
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
