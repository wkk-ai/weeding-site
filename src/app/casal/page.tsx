"use client";

import Link from "next/link";
import { useMemo } from "react";
import {
  CATEGORIES,
  categoryBudget,
  contractTotal,
  hiredThreads,
  money,
  monthsLeft,
  paidTotal,
  progressOf,
  vendorById,
  type CategoryId,
} from "@/lib/marketplace";
import { Card, MarketShell, btnGold, btnLine, useMarket } from "@/components/market/ui";

export default function CasalPage() {
  const { m, persist, plan, ready } = useMarket();
  const pr = useMemo(() => progressOf(m, plan), [m, plan]);

  const byCat = useMemo(() => {
    const out: Record<string, { contracted: number; paid: number; vendor: string }> = {};
    for (const t of hiredThreads(m)) {
      const v = vendorById(m, t.vendorId);
      if (!v) continue;
      const cur = out[v.category] ?? { contracted: 0, paid: 0, vendor: "" };
      out[v.category] = { contracted: cur.contracted + contractTotal(t), paid: cur.paid + paidTotal(t), vendor: v.name };
    }
    return out;
  }, [m]);

  if (!ready) return <MarketShell role="casal"><p className="pt-10 text-wine/60">Carregando…</p></MarketShell>;

  const names = plan.p1 && plan.p2 ? `${plan.p1} & ${plan.p2}` : "Vocês";
  const months = monthsLeft(plan.date);
  const core = pr.missingCategories.filter((c) => c.phase === 2);
  const next =
    pr.dueInstallments[0]
      ? { title: `Pagar ${pr.dueInstallments[0].inst.n === 0 ? "o sinal" : `a parcela ${pr.dueInstallments[0].inst.n}`} de ${pr.dueInstallments[0].vendor.name}`, href: `/contratos?t=${pr.dueInstallments[0].thread.id}`, cta: "Pagar" }
      : core[0]
        ? { title: `Contratar ${core[0].label.toLowerCase()}`, href: `/fornecedores?cat=${core[0].id}`, cta: "Ver opções" }
        : pr.pendingGuests
          ? { title: `Lembrar ${pr.pendingGuests} convidados de confirmar presença`, href: "/planejar?porta=hoje", cta: "Ver convidados" }
          : { title: "Contratar os fornecedores que faltam", href: "/fornecedores", cta: "Ver fornecedores" };

  const setBudget = (id: CategoryId, value: number) => persist({ ...m, categoryBudget: { ...m.categoryBudget, [id]: value } });

  return (
    <MarketShell role="casal">
      <div className="grid grid-cols-1 gap-6 pt-6 lg:grid-cols-[1.1fr_.9fr]">
        <div>
          <p className="text-xs text-wine/50">
            {plan.p1 || plan.p2 ? `${names}, ` : ""}{plan.city ? `${plan.city}, ` : ""}{plan.date ? plan.date.split("-").reverse().join("/") : "data a definir"}
          </p>
          <h1 className="mt-2 font-display text-5xl text-wine">O casamento está {pr.pct}% pronto</h1>
          <div className="mt-3 h-2 overflow-hidden rounded-full bg-cream" aria-label={`${pr.pct}% pronto`}>
            <div className="h-full rounded-full bg-wine-light transition-all" style={{ width: `${pr.pct}%` }} />
          </div>
          <p className="mt-2 text-sm text-wine/60">
            {months != null ? `Faltam ${months} meses. ` : ""}A porcentagem junta quatro coisas: fornecedores principais contratados, tarefas feitas, convidados que responderam e parcelas pagas.
          </p>

          <Card className="mt-6 border border-accent-ink/50">
            <p className="text-sm text-wine/70">Próximo passo</p>
            <p className="mt-1 font-display text-3xl text-wine">{next.title}</p>
            <Link href={next.href} className={`mt-4 inline-block ${btnGold}`}>
              {next.cta}
            </Link>
          </Card>

          <div className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-4">
            {[
              ["Categorias sem fornecedor", String(pr.missingCategories.length), "/fornecedores"],
              ["Parcelas a pagar", String(pr.dueInstallments.length), "/contratos"],
              ["Convidados sem resposta", String(pr.pendingGuests), "/planejar?porta=hoje"],
              ["Orçamentos em andamento", String(pr.openRequests.length), "/contratos"],
            ].map(([k, val, href]) => (
              <Link key={k} href={href} className="rounded-xl border border-wine/12 p-4">
                <p className="text-xs text-wine/50">{k}</p>
                <p className="font-display text-3xl text-wine">{val}</p>
              </Link>
            ))}
          </div>

          <h2 className="mt-8 font-display text-2xl text-wine">Falta contratar</h2>
          <p className="text-sm text-wine/60">Comecem pelo espaço e pelo buffet: são os itens mais caros e os primeiros a ter a data reservada.</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {pr.missingCategories.length ? (
              pr.missingCategories.map((c) => (
                <Link key={c.id} href={`/fornecedores?cat=${c.id}`} className="rounded-lg border border-wine/20 px-4 py-2 text-sm text-wine">
                  {c.label}
                </Link>
              ))
            ) : (
              <p className="text-sm text-sage">Todas as categorias já têm fornecedor.</p>
            )}
          </div>

          <h2 className="mt-8 font-display text-2xl text-wine">Falta pagar</h2>
          {pr.dueInstallments.length ? (
            <ul className="mt-3 divide-y divide-wine/10 rounded-xl border border-wine/12 px-4">
              {pr.dueInstallments.slice(0, 8).map(({ thread, vendor, inst }) => (
                <li key={`${thread.id}-${inst.n}`} className="flex items-center justify-between gap-3 py-3 text-sm">
                  <div>
                    <strong className="text-wine">{vendor.name}</strong>
                    <p className="text-xs text-wine/50">
                      {inst.n === 0 ? "Sinal" : `Parcela ${inst.n}`}, vence em {inst.due.split("-").reverse().join("/")}
                    </p>
                  </div>
                  <Link href={`/contratos?t=${thread.id}`} className="font-semibold text-wine underline">
                    {money(inst.amount)}
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-2 text-sm text-wine/60">Nenhuma parcela a pagar. Elas aparecem aqui quando um contrato for assinado.</p>
          )}
        </div>

        <div>
          <h2 className="font-display text-2xl text-wine">Orçamento por categoria</h2>
          <p className="text-sm text-wine/60">
            Orçamento total: {plan.budget ? money(plan.budget) : "a definir"}. Já contratado: {money(pr.contracted)}. Já pago: {money(pr.paid)}.
          </p>
          <div className="mt-3 space-y-2">
            {CATEGORIES.map((c) => {
              const planned = categoryBudget(m, plan, c);
              const got = byCat[c.id];
              const over = planned > 0 && got && got.contracted > planned;
              return (
                <div key={c.id} className={`border-b border-wine/10 py-3 ${over ? "bg-accent/30" : ""}`}>
                  <div className="flex items-center justify-between gap-3">
                    <strong className="text-wine">{c.label}</strong>
                    <label className="text-xs text-wine/50">
                      Previsto (R$){" "}
                      <input
                        type="number"
                        min={0}
                        step={500}
                        value={planned || ""}
                        placeholder="definir"
                        onChange={(e) => setBudget(c.id, Number(e.target.value) || 0)}
                        className="w-24 rounded-lg border border-wine/15 px-2 py-1 text-right text-sm text-wine"
                      />
                    </label>
                  </div>
                  {got ? (
                    <p className="mt-1 text-xs text-wine/70">
                      {got.vendor}: contratado {money(got.contracted)}, pago {money(got.paid)}.
                      {over ? ` Ficou ${money(got.contracted - planned)} acima do previsto.` : ""}
                    </p>
                  ) : (
                    <p className="mt-1 text-xs text-wine/60">Ainda sem fornecedor</p>
                  )}
                </div>
              );
            })}
          </div>
          <p className="mt-3 text-xs text-wine/50">
            A sugestão inicial para espaço (10,42%), buffet (17,51%) e decoração (9,63%) vem da pesquisa Casar.com e Assessoria VIP de dezembro de 2025. As outras categorias ficam em branco até vocês preencherem.
          </p>
          <div className="mt-6 flex flex-wrap gap-2">
            <Link href="/planejar?porta=hoje" className={btnLine}>
              Tarefas e convidados
            </Link>
            <Link href="/criar" className={btnLine}>
              Site do casamento
            </Link>
          </div>
        </div>
      </div>
    </MarketShell>
  );
}
