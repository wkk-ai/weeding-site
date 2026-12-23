const BASE_URL =
  process.env.ASAAS_API_URL ?? "https://api-sandbox.asaas.com/v3";

function headers() {
  const key = process.env.ASAAS_API_KEY;
  if (!key) throw new Error("ASAAS_API_KEY not configured");
  return {
    "Content-Type": "application/json",
    access_token: key,
  };
}

async function asaasFetch<T>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const res = await fetch(`${BASE_URL}${path}`, {
    ...options,
    headers: { ...headers(), ...(options.headers as Record<string, string>) },
  });

  if (!res.ok) {
    const body = await res.text();
    throw new Error(`Asaas API error ${res.status}: ${body}`);
  }

  return res.json() as Promise<T>;
}

export interface AsaasCustomer {
  id: string;
  name: string;
  email?: string;
}

export interface AsaasPayment {
  id: string;
  status: string;
  value?: number;
  netValue?: number;
  invoiceUrl?: string;
  bankSlipUrl?: string;
  pixQrCodeId?: string;
  pixCopiaECola?: string;
}

export async function createCustomer(data: {
  name: string;
  email?: string;
  cpfCnpj?: string;
}) {
  return asaasFetch<AsaasCustomer>("/customers", {
    method: "POST",
    body: JSON.stringify(data),
  });
}

export async function createPixPayment(data: {
  customer: string;
  value: number;
  description: string;
  externalReference?: string;
  split?: Array<{ walletId: string; percentualValue: number }>;
}) {
  return asaasFetch<AsaasPayment>("/payments", {
    method: "POST",
    body: JSON.stringify({
      billingType: "PIX",
      dueDate: new Date().toISOString().split("T")[0],
      ...data,
    }),
  });
}

export async function createCardPayment(data: {
  customer: string;
  value: number;
  description: string;
  externalReference?: string;
  creditCardToken?: string;
}) {
  return asaasFetch<AsaasPayment>("/payments", {
    method: "POST",
    body: JSON.stringify({
      billingType: "CREDIT_CARD",
      dueDate: new Date().toISOString().split("T")[0],
      ...data,
    }),
  });
}

/** Código PIX copia e cola e imagem do QR de uma cobrança (a criação não devolve isso). */
export async function getPixQrCode(paymentId: string) {
  return asaasFetch<{ encodedImage: string; payload: string; expirationDate: string }>(
    `/payments/${paymentId}/pixQrCode`,
  );
}

export async function getPayment(id: string) {
  return asaasFetch<AsaasPayment>(`/payments/${id}`);
}

export function estimateProcessingFeeCents(
  amountCents: number,
  method: "pix" | "card",
): number {
  if (method === "pix") {
    return 199; // R$1.99 flat per Asaas
  }
  return Math.round(amountCents * 0.0299 + 49);
}

export function calculatePlatformFeeCents(
  amountCents: number,
  feePercent: number,
): number {
  return Math.round(amountCents * (feePercent / 100));
}

/* ---------- marketplace: subcontas, divisão (split) e assinatura ---------- */
// Formatos conferidos na documentação do Asaas em 23/12/2026 (docs.asaas.com). Ainda não testado com chave de sandbox.

export function hasAsaas() {
  return Boolean(process.env.ASAAS_API_KEY);
}

export async function updateCustomer(id: string, data: { name?: string; email?: string; cpfCnpj?: string }) {
  return asaasFetch<AsaasCustomer>(`/customers/${id}`, { method: "PUT", body: JSON.stringify(data) });
}

/** Subconta do fornecedor. Só o walletId é guardado; a chave da subconta não é guardada. */
export async function createSubaccount(data: {
  name: string;
  email: string;
  cpfCnpj: string;
  mobilePhone: string;
  incomeValue: number;
  address: string;
  addressNumber: string;
  province: string;
  postalCode: string;
  companyType?: "MEI" | "LIMITED" | "INDIVIDUAL" | "ASSOCIATION";
  birthDate?: string;
}) {
  return asaasFetch<{ id: string; walletId: string }>("/accounts", { method: "POST", body: JSON.stringify(data) });
}

export type AsaasBilling = "PIX" | "BOLETO" | "CREDIT_CARD" | "UNDEFINED";

/** Cobrança com parte do dinheiro indo direto para a carteira do fornecedor. */
export async function createSplitPayment(data: {
  customer: string;
  billingType: AsaasBilling;
  value: number;
  dueDate: string;
  description: string;
  externalReference: string;
  split: Array<{ walletId: string; fixedValue?: number; percentualValue?: number }>;
}) {
  return asaasFetch<AsaasPayment>("/payments", { method: "POST", body: JSON.stringify(data) });
}

export async function createSubscription(data: {
  customer: string;
  billingType: AsaasBilling;
  value: number;
  nextDueDate: string;
  cycle: "MONTHLY";
  description: string;
  externalReference: string;
}) {
  return asaasFetch<{ id: string; status: string }>("/subscriptions", { method: "POST", body: JSON.stringify(data) });
}

export async function subscriptionPayments(id: string) {
  return asaasFetch<{ data: AsaasPayment[] }>(`/subscriptions/${id}/payments`);
}

export async function cancelSubscription(id: string) {
  return asaasFetch<{ deleted: boolean; id: string }>(`/subscriptions/${id}`, { method: "DELETE" });
}
