import { NextResponse } from "next/server";
import { z } from "zod";
import { getUser } from "@/lib/auth/server";
import { query, queryOne } from "@/lib/server/db";
import { addDays, money, nowIso } from "@/lib/marketplace";
import { addMessage, cents, createContract, setStatus, threadParty } from "@/lib/server/market";

// Cada passo de um pedido com fornecedor de verdade. O servidor confere quem pode fazer o quê.
const action = z.discriminatedUnion("type", [
  z.object({ type: z.literal("message"), text: z.string().trim().min(1).max(4000) }),
  z.object({ type: z.literal("visit") }),
  z.object({ type: z.literal("refuse") }),
  z.object({
    type: z.literal("propose"),
    packageId: z.string().optional(),
    total: z.number().positive().max(100_000_000),
    depositPct: z.number().min(0).max(1),
    installments: z.number().int().min(1).max(12),
    note: z.string().trim().max(2000).default(""),
  }),
  z.object({ type: z.literal("accept") }),
  z.object({ type: z.literal("sign"), name: z.string().trim().max(200).default("") }),
  z.object({
    type: z.literal("review"),
    stars: z.number().int().min(1).max(5),
    quality: z.number().int().min(1).max(5),
    punctuality: z.number().int().min(1).max(5),
    value: z.number().int().min(1).max(5),
    service: z.number().int().min(1).max(5),
    text: z.string().trim().min(1).max(4000),
  }),
]);

const fail = (error: string, status = 400) => NextResponse.json({ error }, { status });

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await getUser();
  if (!user) return fail("Entre na sua conta primeiro.", 401);
  if (!z.string().uuid().safeParse(id).success) return fail("Pedido não encontrado.", 404);
  const party = await threadParty(id, user.id);
  if (!party) return fail("Pedido não encontrado.", 404);
  const parsed = action.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return fail("Dados inválidos.");
  const a = parsed.data;
  const t = await queryOne<{ status: string; vendor_id: string }>("select status, vendor_id from quote_threads where id = $1", [id]);
  if (!t) return fail("Pedido não encontrado.", 404);
  const closed = t.status === "recusado";
  const contract = await queryOne<{ id: string; signed_couple_at: string | null; signed_vendor_at: string | null }>(
    "select id, signed_couple_at, signed_vendor_at from contracts where thread_id = $1",
    [id],
  );

  switch (a.type) {
    case "message":
      if (closed) return fail("Esta conversa foi encerrada.");
      await addMessage(id, party.role, a.text);
      break;

    case "visit":
      if (closed || contract) return fail("Não dá para pedir visita agora.");
      await setStatus(id, "visita");
      await addMessage(
        id,
        party.role,
        party.role === "casal"
          ? "Podemos marcar uma visita ou degustação?"
          : "Podemos marcar uma visita ou degustação. Qual horário fica bom para vocês?",
      );
      break;

    case "refuse":
      if (closed || contract) return fail("Este pedido não pode mais ser recusado.");
      await setStatus(id, "recusado");
      if (party.role === "casal") await addMessage(id, "sistema", "O casal recusou a proposta.");
      else await addMessage(id, "fornecedor", "Infelizmente não conseguimos atender este pedido.");
      break;

    case "propose": {
      if (party.role !== "fornecedor") return fail("Só o fornecedor envia proposta.", 403);
      if (closed || contract) return fail("Este pedido não aceita nova proposta.");
      const pkg = a.packageId
        ? await queryOne<{ id: string; name: string }>("select id, name from vendor_packages where id = $1 and vendor_id = $2", [
            a.packageId,
            t.vendor_id,
          ])
        : null;
      await query(
        `insert into proposals (thread_id, package_id, total_cents, deposit_pct, installments, valid_until, note)
         values ($1, $2, $3, $4, $5, $6, $7)`,
        [id, pkg?.id ?? null, cents(a.total), a.depositPct, a.installments, addDays(nowIso(), 15), a.note || null],
      );
      if (t.status !== "visita") await setStatus(id, "proposta");
      await addMessage(id, "fornecedor", `Proposta enviada: ${pkg?.name ?? "pacote personalizado"}, ${money(a.total)}.`);
      break;
    }

    case "accept": {
      if (party.role !== "casal") return fail("Só o casal aceita a proposta.", 403);
      if (closed) return fail("Esta conversa foi encerrada.");
      if (!(await createContract(id))) return fail("Ainda não há proposta para aceitar.");
      await setStatus(id, "contrato");
      await addMessage(id, "sistema", "Proposta aceita. O contrato está pronto para assinatura.");
      break;
    }

    case "sign": {
      if (!contract) return fail("O contrato ainda não existe.");
      if (party.role === "casal") {
        if (contract.signed_couple_at) return fail("Vocês já assinaram.");
        const name = a.name || party.coupleNames;
        await query("update contracts set signed_couple_name = $2, signed_couple_at = now() where id = $1", [contract.id, name]);
        await addMessage(id, "sistema", `Contrato assinado por ${name}.`);
      } else {
        if (contract.signed_vendor_at) return fail("Você já assinou.");
        const v = await queryOne<{ name: string }>("select name from vendors where id = $1", [party.vendorId]);
        await query("update contracts set signed_vendor_at = now() where id = $1", [contract.id]);
        await addMessage(id, "sistema", `Contrato assinado por ${v?.name ?? "fornecedor"}.`);
      }
      break;
    }

    case "review": {
      if (party.role !== "casal") return fail("Só o casal avalia.", 403);
      if (!contract?.signed_couple_at || !contract.signed_vendor_at) return fail("Só dá para avaliar depois do contrato assinado.");
      const done = await query(
        `insert into vendor_reviews (contract_id, vendor_id, author, stars, quality, punctuality, value, service, body)
         values ($1, $2, $3, $4, $5, $6, $7, $8, $9) on conflict (contract_id) do nothing returning id`,
        [contract.id, t.vendor_id, party.coupleNames, a.stars, a.quality, a.punctuality, a.value, a.service, a.text],
      );
      if (!done.length) return fail("Vocês já avaliaram este fornecedor.");
      break;
    }
  }
  return NextResponse.json({ ok: true });
}
