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
  responseLabel,
} from "@/lib/marketplace";
import { Steps } from "@/components/market/steps";
import type { PlanState } from "@/lib/planning";
import { Card, MarketShell, PageTitle, Stars, btnGold, btnLine, btnWine, field, useMarket, useToast, type MarketAction } from "@/components/market/ui";

function Contratos() {
  const sp = useSearchParams();
  const { m, persist, plan, ready, act, remote, refresh, postJson } = useMarket();
  const { flash, node } = useToast();
  const [sel, setSel] = useState<string | null>(sp.get("t"));
  const threads = m.threads;
  const current = threads.find((t) => t.id === sel) ?? threads[0];

  // Pedido de exemplo muda no aparelho; pedido com fornecedor de verdade muda no servidor (action).
  const update = (t: Thread, patch: Partial<Thread>, extra?: Partial<MarketState>, action?: MarketAction) => {
    if (t.remote) {
      if (action) void act(t.id, action).then((err) => err && flash(err));
      return;
    }
    persist({ ...m, ...extra, threads: m.threads.map((x) => (x.id === t.id ? { ...x, ...patch } : x)) });
  };

  if (!ready) return <MarketShell role="casal"><p className="pt-10 text-wine/60">Carregando…</p></MarketShell>;

  return (
    <MarketShell role="casal">
      {node}
      <PageTitle title="Contratos" sub="Os pedidos de orçamento, as propostas e as parcelas de cada fornecedor." />
      {!threads.length ? (
        <Card className="mt-6">
          <p className="text-wine/70">Vocês ainda não pediram nenhum orçamento. Os pedidos aparecem aqui assim que forem enviados.</p>
          <Link href="/fornecedores" className={`mt-3 inline-block ${btnGold}`}>
            Ver fornecedores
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
                  {t.status === "recusado" ? <p className="mt-1 text-xs text-wine/60">Conversa encerrada</p> : null}
                </button>
              );
            })}
          </div>
          {current ? <ThreadView
              key={current.id}
              t={current}
              m={m}
              update={update}
              flash={flash}
              plan={plan}
              payments={remote.payments}
              payReal={async (n, method, cpf) => {
                const r = await postJson("/api/market/installments", { threadId: current.id, n, method, cpf });
                await refresh();
                if (!r.ok && !r.url) flash(r.error ?? "Não deu certo.");
                else if (r.url && r.ok) window.open(r.url, "_blank", "noopener");
              }}
            /> : null}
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
  payments,
  payReal,
}: {
  payments: boolean;
  payReal: (n: number, method: "pix" | "boleto" | "cartao", cpf: string) => Promise<void>;
  t: Thread;
  m: MarketState;
  update: (t: Thread, patch: Partial<Thread>, extra?: Partial<MarketState>, action?: MarketAction) => void;
  flash: (s: string) => void;
  plan: PlanState;
}) {
  const planNames = [plan.p1, plan.p2];
  const v = vendorById(m, t.vendorId);
  const [text, setText] = useState("");
  const [signName, setSignName] = useState(planNames.filter(Boolean).join(" e "));
  const [method, setMethod] = useState<PayMethod>("pix");
  const [cpf, setCpf] = useState("");
  const [paying, setPaying] = useState<number | null>(null);
  const [review, setReview] = useState({ stars: 5, quality: 5, punctuality: 5, value: 5, service: 5, text: "" });
  if (!v) return null;
  const pkg = v.packages.find((p) => p.id === t.proposal?.packageId);
  const total = contractTotal(t);
  const paid = paidTotal(t);
  const allPaid = total > 0 && paid >= total;
  // Pagamento real: chave do Asaas configurada e fornecedor com conta de recebimento ligada.
  const realPay = Boolean(t.remote && payments && v?.canReceive);
  const methods = (Object.keys(PAYMENT_FEES) as PayMethod[]).filter((k) => !realPay || k !== "cartao_parcelado");

  const say = () => {
    if (!text.trim()) return;
    update(t, { messages: [...t.messages, { from: "casal", text: text.trim(), at: nowIso() }] }, undefined, { type: "message", text: text.trim() });
    setText("");
  };

  const accept = () => {
    if (!t.proposal) return;
    update(t, {
      status: "contrato",
      contract: { installments: buildInstallments(t.proposal.total, t.proposal.depositPct, t.proposal.installments, t.date) },
      messages: [...t.messages, { from: "sistema", text: "Proposta aceita. O contrato está pronto para assinatura.", at: nowIso() }],
    }, undefined, { type: "accept" });
    flash("Contrato pronto. Depois que vocês assinarem, o fornecedor assina.");
  };

  const refuse = () => {
    update(t, { status: "recusado", messages: [...t.messages, { from: "sistema", text: "O casal recusou a proposta.", at: nowIso() }] }, undefined, { type: "refuse" });
  };

  const sign = () => {
    if (!signName.trim() || !t.contract) return;
    const c = { ...t.contract, signedCouple: signName.trim() };
    if (c.signedVendor) c.signedAt = nowIso();
    update(t, { contract: c, messages: [...t.messages, { from: "sistema", text: `Contrato assinado por ${signName.trim()}.`, at: nowIso() }] }, undefined, { type: "sign", name: signName.trim() });
    flash(c.signedVendor ? "Contrato assinado pelos dois lados." : "Contrato assinado. Falta a assinatura do fornecedor.");
  };

  const pay = async (n: number) => {
    if (!t.contract) return;
    if (t.remote) {
      if (!realPay) {
        flash("O pagamento a fornecedores de verdade ainda não está ligado.");
        return;
      }
      const digits = cpf.replace(/\D/g, "");
      if (digits.length !== 11 && digits.length !== 14) {
        flash("Digitem o CPF de quem vai pagar.");
        return;
      }
      setPaying(n);
      await payReal(n, method === "cartao_parcelado" ? "cartao" : (method as "pix" | "boleto" | "cartao"), digits);
      setPaying(null);
      return;
    }
    const installments = t.contract.installments.map((i) => (i.n === n ? { ...i, paid: true, paidAt: nowIso(), method } : i));
    update(t, { contract: { ...t.contract, installments } });
    flash("Parcela paga (demonstração, nada foi cobrado).");
  };

  const sendReview = () => {
    if (!review.text.trim()) {
      flash("Escrevam pelo menos uma frase sobre o serviço.");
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
    update(t, { reviewed: true }, { reviewsAdded: { ...m.reviewsAdded, [v.id]: [r, ...(m.reviewsAdded[v.id] ?? [])] } }, { type: "review", ...review, text: review.text.trim() });
    flash("Avaliação publicada.");
  };

  return (
    <div className="space-y-4">
      <Card>
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-xs text-wine/50">{categoryOf(v.category).label}</p>
            <Link href={`/fornecedores/perfil?id=${v.id}`} className="font-display text-2xl text-wine underline">
              {v.name}
            </Link>
            <p className="text-sm text-wine/60">
              {t.guests} convidados, {t.date ? t.date.split("-").reverse().join("/") : "data a definir"}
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
            Aguardando a proposta. {v.name} {responseLabel(v)}.
          </p>
          <p className="mt-2 text-xs text-wine/50">
            Nesta demonstração, vocês podem responder no lugar do fornecedor:{" "}
            <Link href={`/painel-fornecedor?v=${v.id}&t=${t.id}`} className="font-semibold text-wine underline">
              abrir o painel do fornecedor
            </Link>
            .
          </p>
        </Card>
      ) : null}

      {t.proposal && (t.status === "proposta" || t.status === "visita") ? (
        <Card className="border border-accent-ink/50">
          <p className="text-sm font-semibold text-wine">Proposta</p>
          <p className="font-display text-3xl text-wine">{money(t.proposal.total)}</p>
          <p className="text-sm text-wine/70">
            {pkg?.name ?? "Pacote personalizado"}. Sinal de {Math.round(t.proposal.depositPct * 100)}% e mais {t.proposal.installments} parcela(s). Vale até{" "}
            {t.proposal.validUntil.split("-").reverse().join("/")}.
          </p>
          {t.proposal.note ? <p className="mt-2 text-sm text-wine/80">{t.proposal.note}</p> : null}
          <div className="mt-4 flex flex-wrap gap-2">
            <button type="button" onClick={accept} className={btnGold}>
              Aceitar proposta
            </button>
            {t.status === "proposta" ? (
              <button
                type="button"
                onClick={() =>
                  update(t, {
                    status: "visita",
                    messages: [...t.messages, { from: "casal", text: "Podemos marcar uma visita ou degustação?", at: nowIso() }],
                  }, undefined, { type: "visit" })
                }
                className={btnLine}
              >
                Pedir visita ou degustação
              </button>
            ) : null}
            <button type="button" onClick={refuse} className={btnLine}>
              Recusar proposta
            </button>
          </div>
        </Card>
      ) : null}

      {t.status === "contrato" && t.contract ? (
        <Card>
          <p className="text-sm font-semibold text-wine">Contrato</p>
          <div className="mt-2 max-h-56 space-y-2 overflow-auto rounded-xl bg-cream p-4 text-xs text-wine/80">
            {(t.contractBody ?? contractText(t, v, plan)).map((line) => (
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
                  pendente.{" "}
                  {t.remote ? (
                    `${v.name} assina pelo painel do fornecedor.`
                  ) : (
                    <Link href={`/painel-fornecedor?v=${v.id}&t=${t.id}`} className="underline">
                      Assinar como fornecedor (demonstração)
                    </Link>
                  )}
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
                Assinar contrato
              </button>
            </div>
          ) : null}
        </Card>
      ) : null}

      {t.contract ? (
        <Card>
          <div className="flex items-center justify-between">
            <p className="text-sm font-semibold text-wine">Parcelas</p>
            <p className="text-sm text-wine/70">
              {money(paid)} pagos de {money(total)}
            </p>
          </div>
          {t.remote && !realPay ? (
            <p className="mt-2 rounded-xl bg-cream p-3 text-sm text-wine/80">
              {payments
                ? `${v.name} ainda não ligou a conta de recebimento. Assim que ligar, as parcelas podem ser pagas aqui.`
                : `O pagamento das parcelas pela plataforma ainda não está ligado. Por enquanto, combinem o pagamento direto com ${v.name}.`}
            </p>
          ) : !signed(t) ? (
            <p className="mt-2 text-sm text-wine/60">O pagamento fica disponível depois que os dois lados assinarem.</p>
          ) : null}
          <label className="mt-3 block text-xs text-wine/60">
            Pagar com
            <select value={method} onChange={(e) => setMethod(e.target.value as PayMethod)} className={field}>
              {methods.map((k) => (
                <option key={k} value={k}>
                  {PAYMENT_FEES[k].label}
                </option>
              ))}
            </select>
          </label>
          {realPay ? (
            <label className="mt-3 block text-xs text-wine/60">
              CPF de quem paga (o Asaas pede para emitir a cobrança)
              <input inputMode="numeric" className={field} value={cpf} onChange={(e) => setCpf(e.target.value)} placeholder="000.000.000-00" />
            </label>
          ) : null}
          <ul className="mt-3 divide-y divide-wine/10">
            {t.contract.installments.map((i) => (
              <li key={i.n} className="flex items-center justify-between gap-3 py-3 text-sm">
                <div>
                  <strong className="text-wine">{i.n === 0 ? "Sinal" : `Parcela ${i.n}`}</strong>
                  <p className="text-xs text-wine/50">
                    Vence em {i.due.split("-").reverse().join("/")}.
                    {!i.paid ? ` Taxa do meio de pagamento: ${money2(payFee(method, i.amount))}.` : ""}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <span className="font-semibold text-wine">{money(i.amount)}</span>
                  {i.paid ? (
                    <span className="text-xs font-semibold text-sage">pago</span>
                  ) : i.payUrl ? (
                    <span className="flex flex-col items-end gap-1">
                      <a href={i.payUrl} target="_blank" rel="noopener noreferrer" className={btnGold}>
                        Abrir cobrança
                      </a>
                      {i.pixCode ? (
                        <button
                          type="button"
                          onClick={() => void navigator.clipboard.writeText(i.pixCode ?? "").then(() => flash("Pix copia e cola copiado."))}
                          className="text-xs text-wine/70 underline"
                        >
                          Copiar Pix
                        </button>
                      ) : null}
                      <span className="text-[11px] text-wine/50">Fica como pago quando o Asaas confirmar.</span>
                    </span>
                  ) : (
                    <button type="button" onClick={() => void pay(i.n)} disabled={!signed(t) || (t.remote && !realPay) || paying === i.n} className={btnGold}>
                      {paying === i.n ? "Gerando…" : "Pagar parcela"}
                    </button>
                  )}
                </div>
              </li>
            ))}
          </ul>
          <p className="mt-2 text-xs text-wine/50">
            O dinheiro vai direto para a conta do fornecedor. A plataforma cobra {Math.round(COMMISSION * 100)}% de comissão do fornecedor, não de vocês. A taxa do Pix, boleto ou cartão aparece separada e segue a tabela pública do Asaas.
          </p>
        </Card>
      ) : null}

      {(t.remote ? signed(t) : allPaid) && !t.reviewed ? (
        <Card>
          <p className="font-display text-2xl text-wine">Como foi o serviço?</p>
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
            placeholder="Contem em uma ou duas frases como foi"
            value={review.text}
            onChange={(e) => setReview({ ...review, text: e.target.value })}
          />
          <button type="button" onClick={sendReview} className={`mt-3 ${btnGold}`}>
            Publicar avaliação
          </button>
        </Card>
      ) : null}

      <Card>
        <p className="text-sm font-semibold text-wine">Conversa</p>
        <div className="mt-3 max-h-72 space-y-2 overflow-auto">
          {t.messages.map((msg, i) => (
            <div
              key={i}
              className={`max-w-[85%] rounded-2xl px-3 py-2 text-sm ${
                msg.from === "casal"
                  ? "ml-auto bg-wine text-white"
                  : msg.from === "fornecedor"
                    ? "bg-cream text-wine"
                    : "mx-auto bg-cream text-center text-xs text-wine/70"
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
              placeholder="Escrever mensagem"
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
