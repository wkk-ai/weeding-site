import "server-only";
import { queryOne, query } from "@/lib/server/db";
import { createCustomer, updateCustomer } from "@/lib/asaas";

/** Cliente no Asaas do casal ou do fornecedor. Cria uma vez e guarda o id; atualiza CPF/CNPJ quando vier. */
export async function ensureCustomer(
  kind: "tenant" | "vendor",
  id: string,
  data: { name: string; email: string; cpfCnpj?: string },
) {
  const table = kind === "tenant" ? "tenants" : "vendors";
  const row = await queryOne<{ asaas_customer_id: string | null }>(`select asaas_customer_id from ${table} where id = $1`, [id]);
  if (row?.asaas_customer_id) {
    if (data.cpfCnpj) await updateCustomer(row.asaas_customer_id, { cpfCnpj: data.cpfCnpj });
    return row.asaas_customer_id;
  }
  const c = await createCustomer(data);
  await query(`update ${table} set asaas_customer_id = $2 where id = $1`, [id, c.id]);
  return c.id;
}

/** Erro do Asaas em frase simples para a tela, sem detalhes internos. */
export function asaasError(err: unknown) {
  const msg = err instanceof Error ? err.message : "";
  const m = /"description":"([^"]+)"/.exec(msg);
  return m ? `O Asaas recusou: ${m[1]}` : "O Asaas não respondeu. Tentem de novo em alguns minutos.";
}

export function todayIso() {
  // Data de hoje em São Paulo (o Asaas recusa vencimento no passado).
  return new Date(Date.now() - 3 * 3600_000).toISOString().slice(0, 10);
}

export function onlyDigits(s: string) {
  return s.replace(/\D/g, "");
}
