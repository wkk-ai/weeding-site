"use client";

import Link from "next/link";
import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  COMMISSION,
  PAYMENT_FEES,
  buildInstallments,
  categoryOf,
  contractText,
  contractTotal,
  money,
  money2,
  nowIso,
  paidTotal,
  payFee,
  signed,
  vendorById,
  type MarketState,
  type PayMethod,
  type Review,
  type Thread,
  newId,
} from "@/lib/marketplace";
import { Steps } from "@/components/market/steps";
import type { PlanState } from "@/lib/planning";
import { Card, MarketShell, PageTitle, Stars, btnGold, btnLine, btnWine, field, useMarket, useToast } from "@/components/market/ui";

function Contratos() {
  const sp = useSearchParams();
  const { m, persist, plan, ready } = useMarket();
  const { flash, node } = useToast();
  const [sel, setSel] = useState<string | null>(sp.get("t"));
  const threads = m.threads;
  const current = threads.find((t) => t.id === sel) ?? threads[0];

  const update = (t: Thread, patch: Partial<Thread>, extra?: Partial<MarketState>) => {
    persist({ ...m, ...extra, threads: m.threads.map((x) => (x.id === t.id ? { ...x, ...patch } : x)) });
  };

  if (!ready) return <MarketShell role="casal"><p className="pt-10 text-wine/60">Carregando…</p></MarketShell>;

  return (
    <MarketShell role="casal">
      {node}
      <PageTitle kicker="Contratos" title="Pedidos, propostas e parcelas." sub="Tudo que vocês combinaram com cada fornecedor, num lugar só." />
      {!threads.length ? (
        <Card className="mt-6">
          <p className="text-wine/70">Nenhum pedido ainda.</p>
          <Link href="/fornecedores" className={`mt-3 inline-block ${btnGold}`}>
            Achar fornecedores
          </Link>
        </Card>
      ) : (
        <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-[.8fr_1.2fr]">
          <div className="space-y-3">
            {threads.map((t) => {
              const v = vendorById(m, t.vendorId);
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setSel(t.id)}
                  className={`block w-full rounded-2xl bg-white p-4 text-left shadow-sm ${current?.id === t.id ? "ring-2 ring-wine/30" : ""}`}
                >
                  <p className="text-xs text-wine/50">{v ? categoryOf(v.category).label : ""}</p>
                  <strong className="text-wine">{v?.name ?? "Fornecedor"}</strong>
                  <div className="mt-2">
                    <Steps t={t} />
                  </div>
                  {t.status === "recusado" ? <p className="mt-1 text-xs text-wine/50">Encerrado</p> : null}
                </button>
              );
            })}
          </div>
          {current ? <ThreadView key={current.id} t={current} m={m} update={update} flash={flash} plan={plan} /> : null}
        </div>
      )}
    </MarketShell>
  );
}

function ThreadView({
  t,
  m,
  update,
  flash,
  plan,
}: {
  t: Thread;
  m: MarketState;
  update: (t: Thread, patch: Partial<Thread>, extra?: Partial<MarketState>) => void;
  flash: (s: string) => void;
  plan: PlanState;
}) {
  const planNames = [plan.p1, plan.p2];
  const v = vendorById(m, t.vendorId);
  const [text, setText] = useState("");
  const [signName, setSignName] = useState(planNames.filter(Boolean).join(" e "));
  const [method, setMethod] = useState<PayMethod>("pix");
  const [review, setReview] = useState({ stars: 5, quality: 5, punctuality: 5, value: 5, service: 5, text: "" });
  if (!v) return null;
  const pkg = v.packages.find((p) => p.id === t.proposal?.packageId);
  const total = contractTotal(t);
  const paid = paidTotal(t);
  const allPaid = total > 0 && paid >= total;

  const say = () => {
    if (!text.trim()) return;
    update(t, { messages: [...t.messages, { from: "casal", text: text.trim(), at: nowIso() }] });
    setText("");
  };

  const accept = () => {
    if (!t.proposal) return;
    update(t, {
      status: "contrato",
      contract: { installments: buildInstallments(t.proposal.total, t.proposal.depositPct, t.proposal.installments, t.date) },
      messages: [...t.messages, { from: "sistema", text: "Proposta aceita. Contrato gerado para assinatura.", at: nowIso() }],
    });
    flash("Contrato gerado. Assinem e esperem o fornecedor assinar.");
  };

  const refuse = () => {
    update(t, { status: "recusado", messages: [...t.messages, { from: "sistema", text: "O casal encerrou a conversa.", at: nowIso() }] });
  };

  const sign = () => {
    if (!signName.trim() || !t.contract) return;
    const c = { ...t.contract, signedCouple: signName.trim() };
    if (c.signedVendor) c.signedAt = nowIso();
    update(t, { contract: c, messages: [...t.messages, { from: "sistema", text: `Contrato assinado por ${signName.trim()}.`, at: nowIso() }] });
    flash(c.signedVendor ? "Contrato fechado pelos dois lados." : "Assinado. Falta o fornecedor.");
  };

  const pay = (n: number) => {
    if (!t.contract) return;
    const installments = t.contract.installments.map((i) => (i.n === n ? { ...i, paid: true, paidAt: nowIso(), method } : i));
    update(t, { contract: { ...t.contract, installments } });
    flash("Pagamento registrado (demonstração).");
  };

  const sendReview = () => {
    if (!review.text.trim()) {
      flash("Escreva uma frase sobre o serviço.");
      return;
    }
    const r: Review = {
      id: newId("r"),
      author: planNames.filter(Boolean).join(" e ") || "Casal",
      ...review,
      text: review.text.trim(),
      date: nowIso().slice(0, 10),
      verified: true,
    };
    update(t, { reviewed: true }, { reviewsAdded: { ...m.reviewsAdded, [v.id]: [r, ...(m.reviewsAdded[v.id] ?? [])] } });
    flash("Avaliação publicada como contratação verificada.");
  };

  return (
    <div className="space-y-4">
      <Card>
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-xs text-wine/50">{categoryOf(v.category).label}</p>
            <Link href={`/fornecedores/perfil?id=${v.id}`} className="font-serif text-2xl italic text-wine underline">
              {v.name}
            </Link>
            <p className="text-sm text-wine/60">
              {t.guests} convidados · {t.date || "data a definir"}
            </p>
          </div>
          <Stars value={v.reviews.length ? v.reviews.reduce((s, r) => s + r.stars, 0) / v.reviews.length : 0} />
        </div>
        <div className="mt-3">
          <Steps t={t} />
        </div>
      </Card>

      {t.status === "pedido" ? (
        <Card>
          <p className="text-sm text-wine/70">
            Esperando a proposta. {v.name} costuma responder em ~{v.responseHours}h.
          </p>
          <p className="mt-2 text-xs text-wine/50">
            Na demonstração, vocês mesmos podem responder como o fornecedor:{" "}
            <Link href={`/painel-fornecedor?v=${v.id}&t=${t.id}`} className="font-semibold text-wine underline">
              abrir o painel do fornecedor
            </Link>
            .
          </p>
        </Card>
      ) : null}

      {t.proposal && (t.status === "proposta" || t.status === "visita") ? (
        <Card className="border border-[#c4a574]/50">
          <p className="text-xs uppercase tracking-wide text-wine/50">Proposta</p>
          <p className="font-serif text-3xl text-wine">{money(t.proposal.total)}</p>
          <p className="text-sm text-wine/70">
            {pkg?.name ?? "Pacote personalizado"} · sinal {Math.round(t.proposal.depositPct * 100)}% + {t.proposal.installments} parcela(s) · válida até{" "}
            {t.proposal.validUntil}
          </p>
          {t.proposal.note ? <p className="mt-2 text-sm text-wine/80">{t.proposal.note}</p> : null}
          <div className="mt-4 flex flex-wrap gap-2">
            <button type="button" onClick={accept} className={btnGold}>
              Aceitar e gerar contrato
            </button>
            {t.status === "proposta" ? (
              <button
                type="button"
                onClick={() =>
                  update(t, {
                    status: "visita",
                    messages: [...t.messages, { from: "casal", text: "Podemos marcar uma visita ou degustação?", at: nowIso() }],
                  })
                }
                className={btnLine}
              >
                Pedir visita
              </button>
            ) : null}
            <button type="button" onClick={refuse} className={btnLine}>
              Não, obrigado
            </button>
          </div>
        </Card>
      ) : null}

      {t.status === "contrato" && t.contract ? (
        <Card>
          <p className="text-xs uppercase tracking-wide text-wine/50">Contrato</p>
          <div className="mt-2 max-h-56 space-y-2 overflow-auto rounded-xl bg-cream p-4 text-xs text-wine/80">
            {contractText(t, v, plan).map((line) => (
              <p key={line}>{line}</p>
            ))}
          </div>
          <div className="mt-3 grid grid-cols-1 gap-2 text-sm md:grid-cols-2">
            <p>
              Casal: {t.contract.signedCouple ? <strong className="text-sage">assinado por {t.contract.signedCouple}</strong> : <span className="text-wine/60">pendente</span>}
            </p>
            <p>
              Fornecedor:{" "}
              {t.contract.signedVendor ? (
                <strong className="text-sage">assinado</strong>
              ) : (
                <span className="text-wine/60">
                  pendente ·{" "}
                  <Link href={`/painel-fornecedor?v=${v.id}&t=${t.id}`} className="underline">
                    assinar como fornecedor (demo)
                  </Link>
                </span>
              )}
            </p>
          </div>
          {!t.contract.signedCouple ? (
            <div className="mt-3 flex flex-wrap items-end gap-2">
              <label className="flex-1 text-xs text-wine/60">
                Nome completo para assinar
                <input className={field} value={signName} onChange={(e) => setSignName(e.target.value)} />
              </label>
              <button type="button" onClick={sign} disabled={!signName.trim()} className={btnWine}>
                Assinar
              </button>
            </div>
          ) : null}
        </Card>
      ) : null}

      {t.contract ? (
        <Card>
          <div className="flex items-center justify-between">
            <p className="text-xs uppercase tracking-wide text-wine/50">Parcelas</p>
            <p className="text-sm text-wine/70">
              {money(paid)} de {money(total)}
            </p>
          </div>
          {!signed(t) ? <p className="mt-2 text-sm text-wine/60">O pagamento abre quando os dois lados assinarem.</p> : null}
          <label className="mt-3 block text-xs text-wine/60">
            Pagar com
            <select value={method} onChange={(e) => setMethod(e.target.value as PayMethod)} className={field}>
              {(Object.keys(PAYMENT_FEES) as PayMethod[]).map((k) => (
                <option key={k} value={k}>
                  {PAYMENT_FEES[k].label}
                </option>
              ))}
            </select>
          </label>
          <ul className="mt-3 divide-y divide-wine/10">
            {t.contract.installments.map((i) => (
              <li key={i.n} className="flex items-center justify-between gap-3 py-3 text-sm">
                <div>
                  <strong className="text-wine">{i.n === 0 ? "Sinal" : `Parcela ${i.n}`}</strong>
                  <p className="text-xs text-wine/50">
                    vence {i.due}
                    {!i.paid ? ` · taxa do meio de pagamento ${money2(payFee(method, i.amount))}` : ""}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <span className="font-semibold text-wine">{money(i.amount)}</span>
                  {i.paid ? (
                    <span className="text-xs font-semibold text-sage">pago</span>
                  ) : (
                    <button type="button" onClick={() => pay(i.n)} disabled={!signed(t)} className={btnGold}>
                      Pagar
                    </button>
                  )}
                </div>
              </li>
            ))}
          </ul>
          <p className="mt-2 text-xs text-wine/50">
            O dinheiro vai direto para a conta do fornecedor pelo split. A plataforma fica com {Math.round(COMMISSION * 100)}% de comissão, paga pelo
            fornecedor. A taxa do meio de pagamento aparece separada (referência: tabela pública do Asaas).
          </p>
        </Card>
      ) : null}

      {allPaid && !t.reviewed ? (
        <Card>
          <p className="font-serif text-2xl italic text-wine">Como foi?</p>
          <div className="mt-3 grid grid-cols-2 gap-3 text-xs text-wine/60 md:grid-cols-5">
            {(
              [
                ["stars", "Nota geral"],
                ["quality", "Qualidade"],
                ["punctuality", "Pontualidade"],
                ["value", "Custo-benefício"],
                ["service", "Atendimento"],
              ] as const
            ).map(([k, label]) => (
              <label key={k}>
                {label}
                <select
                  className={field}
                  value={review[k]}
                  onChange={(e) => setReview({ ...review, [k]: Number(e.target.value) })}
                >
                  {[5, 4, 3, 2, 1].map((n) => (
                    <option key={n} value={n}>
                      {n}
                    </option>
                  ))}
                </select>
              </label>
            ))}
          </div>
          <textarea
            className={field}
            rows={3}
            placeholder="Conte em uma ou duas frases"
            value={review.text}
            onChange={(e) => setReview({ ...review, text: e.target.value })}
          />
          <button type="button" onClick={sendReview} className={`mt-3 ${btnGold}`}>
            Publicar avaliação
          </button>
        </Card>
      ) : null}

      <Card>
        <p className="text-xs uppercase tracking-wide text-wine/50">Conversa</p>
        <div className="mt-3 max-h-72 space-y-2 overflow-auto">
          {t.messages.map((msg, i) => (
            <div
              key={i}
              className={`max-w-[85%] rounded-2xl px-3 py-2 text-sm ${
                msg.from === "casal"
                  ? "ml-auto bg-wine text-white"
                  : msg.from === "fornecedor"
                    ? "bg-cream text-wine"
                    : "mx-auto bg-[#f8efe0] text-center text-xs text-wine/70"
              }`}
            >
              {msg.text}
            </div>
          ))}
        </div>
        {t.status !== "recusado" ? (
          <div className="mt-3 flex gap-2">
            <input
              className="flex-1 rounded-full border border-wine/15 px-4 py-2.5 text-sm"
              placeholder="Escrever"
              value={text}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && say()}
            />
            <button type="button" onClick={say} className={btnWine}>
              Enviar
            </button>
          </div>
        ) : null}
      </Card>
    </div>
  );
}

export default function ContratosPage() {
  return (
    <Suspense>
      <Contratos />
    </Suspense>
  );
}
