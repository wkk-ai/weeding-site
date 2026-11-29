"use client";

import Link from "next/link";
import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  COMMISSION,
  PRO_PRICE,
  addDays,
  allVendors,
  avgStars,
  categoryOf,
  contractTotal,
  fromPrice,
  money,
  money2,
  nowIso,
  paidTotal,
  pkgFits,
  pkgTotal,
  signed,
  unitLabel,
  type MarketState,
  type Pkg,
  type PriceUnit,
  type Thread,
  type Vendor,
  newId,
} from "@/lib/marketplace";
import { Steps } from "@/components/market/steps";
import { Card, MarketShell, PageTitle, Stars, btnGold, btnLine, btnWine, field, useMarket, useToast } from "@/components/market/ui";

type Tab = "pedidos" | "agenda" | "pacotes" | "recebimentos" | "desempenho" | "pro";

const TABS: { id: Tab; label: string }[] = [
  { id: "pedidos", label: "Pedidos" },
  { id: "agenda", label: "Agenda" },
  { id: "pacotes", label: "Pacotes" },
  { id: "recebimentos", label: "Recebimentos" },
  { id: "desempenho", label: "Desempenho" },
  { id: "pro", label: "Plano Pro" },
];

function Painel() {
  const sp = useSearchParams();
  const { m, persist, ready } = useMarket();
  const { flash, node } = useToast();
  const [tab, setTab] = useState<Tab>("pedidos");
  const [openThread, setOpenThread] = useState<string | null>(sp.get("t"));

  useEffect(() => {
    const v = sp.get("v");
    if (ready && v && v !== m.actingVendorId) persist({ ...m, actingVendorId: v });
    // só quando a página abre com ?v=
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready]);

  const vendors = allVendors(m);
  const me = vendors.find((v) => v.id === m.actingVendorId) ?? vendors[0];
  const mine = m.threads.filter((t) => t.vendorId === me.id);

  const updateThread = (t: Thread, patch: Partial<Thread>) =>
    persist({ ...m, threads: m.threads.map((x) => (x.id === t.id ? { ...x, ...patch } : x)) });

  const editMe = (patch: MarketState["vendorEdits"][string]) =>
    persist({ ...m, vendorEdits: { ...m.vendorEdits, [me.id]: { ...(m.vendorEdits[me.id] ?? {}), ...patch } } });

  if (!ready) return <MarketShell role="fornecedor"><p className="pt-10 text-wine/60">Carregando…</p></MarketShell>;

  return (
    <MarketShell role="fornecedor">
      {node}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <PageTitle kicker={`${categoryOf(me.category).label} · ${me.district}`} title={me.name} sub="Seu painel de vendas: pedidos, agenda, contratos e recebimentos." />
        <label className="text-xs text-wine/60">
          Ver painel como (demonstração)
          <select
            value={me.id}
            onChange={(e) => persist({ ...m, actingVendorId: e.target.value })}
            className="mt-1 block rounded-xl border border-wine/15 bg-white px-3 py-2 text-sm text-wine"
          >
            {vendors.map((v) => (
              <option key={v.id} value={v.id}>
                {v.name}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="mt-5 flex gap-2 overflow-x-auto pb-1">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`shrink-0 rounded-full px-4 py-2 text-sm ${tab === t.id ? "bg-wine font-semibold text-white" : "bg-white text-wine/80 shadow-sm"}`}
          >
            {t.label}
            {t.id === "pedidos" && mine.filter((x) => x.status === "pedido").length ? (
              <span className="ml-1 rounded-full bg-[#c4a574] px-1.5 text-[11px] text-[#2a1c18]">{mine.filter((x) => x.status === "pedido").length}</span>
            ) : null}
          </button>
        ))}
      </div>

      <div className="mt-5">
        {tab === "pedidos" && <Pedidos me={me} mine={mine} open={openThread} setOpen={setOpenThread} updateThread={updateThread} flash={flash} />}
        {tab === "agenda" && <Agenda me={me} mine={mine} editMe={editMe} flash={flash} />}
        {tab === "pacotes" && <Pacotes me={me} editMe={editMe} flash={flash} />}
        {tab === "recebimentos" && <Recebimentos mine={mine} />}
        {tab === "desempenho" && <Desempenho me={me} mine={mine} />}
        {tab === "pro" && <Pro me={me} editMe={editMe} flash={flash} />}
      </div>
    </MarketShell>
  );
}

function Pedidos({
  me,
  mine,
  open,
  setOpen,
  updateThread,
  flash,
}: {
  me: Vendor;
  mine: Thread[];
  open: string | null;
  setOpen: (id: string | null) => void;
  updateThread: (t: Thread, patch: Partial<Thread>) => void;
  flash: (s: string) => void;
}) {
  if (!mine.length) {
    return (
      <Card>
        <p className="text-wine/70">Nenhum pedido ainda.</p>
        <p className="mt-2 text-sm text-wine/60">
          Para testar, abra o lado do casal, ache <strong>{me.name}</strong> na busca e peça um orçamento.
        </p>
        <Link href={`/fornecedores/perfil?id=${me.id}`} className={`mt-3 inline-block ${btnGold}`}>
          Ver minha vitrine como casal
        </Link>
      </Card>
    );
  }
  const columns: { label: string; items: Thread[] }[] = [
    { label: "Novos", items: mine.filter((t) => t.status === "pedido") },
    { label: "Proposta e visita", items: mine.filter((t) => t.status === "proposta" || t.status === "visita") },
    { label: "Contrato", items: mine.filter((t) => t.status === "contrato") },
    { label: "Encerrados", items: mine.filter((t) => t.status === "recusado") },
  ];
  const current = mine.find((t) => t.id === open);
  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-[.9fr_1.1fr]">
      <div className="space-y-5">
        {columns.map((c) => (
          <div key={c.label}>
            <p className="text-xs uppercase tracking-wide text-wine/50">
              {c.label} · {c.items.length}
            </p>
            <div className="mt-2 space-y-2">
              {c.items.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setOpen(t.id)}
                  className={`block w-full rounded-2xl bg-white p-4 text-left shadow-sm ${open === t.id ? "ring-2 ring-wine/30" : ""}`}
                >
                  <div className="flex items-center justify-between text-sm">
                    <strong className="text-wine">{t.guests} convidados</strong>
                    <span className="text-wine/60">{t.date || "sem data"}</span>
                  </div>
                  <p className="mt-1 text-xs text-wine/60">
                    {t.budget ? `Orçamento da categoria ${money(t.budget)} · ` : ""}seu menor pacote {money(fromPrice(me, t.guests))}
                  </p>
                  <div className="mt-2">
                    <Steps t={t} />
                  </div>
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>
      {current ? <Responder key={current.id} me={me} t={current} updateThread={updateThread} flash={flash} /> : <Card><p className="text-wine/60">Escolha um pedido.</p></Card>}
    </div>
  );
}

const QUICK = [
  "Oi! Obrigado pelo contato. Mando a proposta ainda hoje.",
  "Temos a data livre. Querem marcar uma visita?",
  "Podemos ajustar o pacote ao orçamento de vocês.",
];

function Responder({ me, t, updateThread, flash }: { me: Vendor; t: Thread; updateThread: (t: Thread, patch: Partial<Thread>) => void; flash: (s: string) => void }) {
  const fit = me.packages.filter((p) => !p.addon && p.unit !== "por_hora" && pkgFits(p, t.guests));
  const [pkgId, setPkgId] = useState(fit[0]?.id ?? me.packages[0]?.id ?? "");
  const pkg = me.packages.find((p) => p.id === pkgId);
  const [total, setTotal] = useState(pkg ? pkgTotal(pkg, t.guests) : 0);
  const [deposit, setDeposit] = useState(30);
  const [parts, setParts] = useState(5);
  const [note, setNote] = useState("");
  const [text, setText] = useState("");
  const fits = t.budget ? total <= t.budget : null;

  const say = (msg: string) => {
    if (!msg.trim()) return;
    updateThread(t, { messages: [...t.messages, { from: "fornecedor", text: msg.trim(), at: nowIso() }] });
    setText("");
  };

  const propose = () => {
    if (!pkg || total <= 0) return;
    updateThread(t, {
      status: t.status === "visita" ? "visita" : "proposta",
      proposal: { packageId: pkg.id, total, validUntil: addDays(nowIso(), 15), depositPct: deposit / 100, installments: parts, note },
      messages: [...t.messages, { from: "fornecedor", text: `Proposta enviada: ${pkg.name}, ${money(total)}.`, at: nowIso() }],
    });
    flash("Proposta enviada ao casal.");
  };

  const signVendor = () => {
    if (!t.contract) return;
    const c = { ...t.contract, signedVendor: me.name };
    if (c.signedCouple) c.signedAt = nowIso();
    updateThread(t, { contract: c, messages: [...t.messages, { from: "sistema", text: `Contrato assinado por ${me.name}.`, at: nowIso() }] });
    flash(c.signedCouple ? "Contrato fechado. Cobrança das parcelas ativada." : "Assinado. Falta o casal.");
  };

  return (
    <div className="space-y-4">
      <Card>
        <p className="text-xs uppercase tracking-wide text-wine/50">Pedido</p>
        <p className="font-serif text-2xl italic text-wine">
          {t.guests} convidados · {t.date || "sem data"}
        </p>
        {t.style ? <p className="text-sm text-wine/70">Estilo: {t.style}</p> : null}
        {t.budget ? (
          <p className={`mt-2 rounded-xl p-3 text-sm ${fits === false ? "bg-[#f8efe0] text-wine" : "bg-cream text-wine/80"}`}>
            Orçamento do casal para {categoryOf(me.category).label.toLowerCase()}: {money(t.budget)}. Sua proposta: {money(total)}
            {fits === false ? " (acima do orçamento deles)" : ""}.
          </p>
        ) : null}
      </Card>

      {(t.status === "pedido" || t.status === "proposta" || t.status === "visita") && (
        <Card>
          <p className="text-xs uppercase tracking-wide text-wine/50">{t.proposal ? "Atualizar proposta" : "Montar proposta"}</p>
          <label className="mt-2 block text-xs text-wine/60">
            Pacote
            <select
              className={field}
              value={pkgId}
              onChange={(e) => {
                setPkgId(e.target.value);
                const p = me.packages.find((x) => x.id === e.target.value);
                if (p) setTotal(pkgTotal(p, t.guests));
              }}
            >
              {me.packages.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} · {money(p.price)} {unitLabel(p)}
                </option>
              ))}
            </select>
          </label>
          <div className="mt-2 grid grid-cols-3 gap-2">
            <label className="text-xs text-wine/60">
              Total (R$)
              <input type="number" className={field} value={total} onChange={(e) => setTotal(Number(e.target.value) || 0)} />
            </label>
            <label className="text-xs text-wine/60">
              Sinal (%)
              <input type="number" min={0} max={100} className={field} value={deposit} onChange={(e) => setDeposit(Math.min(100, Math.max(0, Number(e.target.value) || 0)))} />
            </label>
            <label className="text-xs text-wine/60">
              Parcelas
              <input type="number" min={1} max={12} className={field} value={parts} onChange={(e) => setParts(Math.min(12, Math.max(1, Number(e.target.value) || 1)))} />
            </label>
          </div>
          <label className="mt-2 block text-xs text-wine/60">
            Observação
            <textarea className={field} rows={2} value={note} onChange={(e) => setNote(e.target.value)} />
          </label>
          <p className="mt-2 text-xs text-wine/50">
            Se fechar: você recebe {money(total * (1 - COMMISSION))} ({Math.round(COMMISSION * 100)}% de comissão = {money(total * COMMISSION)}). Sem
            contrato, não paga nada.
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" onClick={propose} className={btnGold}>
              Enviar proposta
            </button>
            {t.status !== "visita" ? (
              <button
                type="button"
                onClick={() => updateThread(t, { status: "visita", messages: [...t.messages, { from: "fornecedor", text: "Visita/degustação: escolham um horário.", at: nowIso() }] })}
                className={btnLine}
              >
                Convidar para visita
              </button>
            ) : null}
            <button
              type="button"
              onClick={() => updateThread(t, { status: "recusado", messages: [...t.messages, { from: "fornecedor", text: "Infelizmente não conseguimos atender este pedido.", at: nowIso() }] })}
              className={btnLine}
            >
              Recusar sem custo
            </button>
          </div>
        </Card>
      )}

      {t.status === "contrato" && t.contract ? (
        <Card>
          <p className="text-xs uppercase tracking-wide text-wine/50">Contrato</p>
          <p className="text-sm text-wine/80">
            Casal: {t.contract.signedCouple ? `assinado (${t.contract.signedCouple})` : "pendente"} · Você: {t.contract.signedVendor ? "assinado" : "pendente"}
          </p>
          {!t.contract.signedVendor ? (
            <button type="button" onClick={signVendor} className={`mt-3 ${btnWine}`}>
              Assinar contrato
            </button>
          ) : null}
          {signed(t) ? (
            <p className="mt-2 text-sm text-sage">
              Recebido {money(paidTotal(t))} de {money(contractTotal(t))}. As parcelas são cobradas automaticamente.
            </p>
          ) : null}
          <Link href={`/contratos?t=${t.id}`} className="mt-2 inline-block text-xs text-wine/60 underline">
            Ver como o casal vê (demo)
          </Link>
        </Card>
      ) : null}

      <Card>
        <p className="text-xs uppercase tracking-wide text-wine/50">Conversa</p>
        <div className="mt-2 max-h-64 space-y-2 overflow-auto">
          {t.messages.map((msg, i) => (
            <div
              key={i}
              className={`max-w-[85%] rounded-2xl px-3 py-2 text-sm ${
                msg.from === "fornecedor" ? "ml-auto bg-wine text-white" : msg.from === "casal" ? "bg-cream text-wine" : "mx-auto bg-[#f8efe0] text-center text-xs text-wine/70"
              }`}
            >
              {msg.text}
            </div>
          ))}
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          {QUICK.map((q) => (
            <button key={q} type="button" onClick={() => say(q)} className="rounded-full bg-cream px-3 py-1.5 text-xs text-wine">
              {q.slice(0, 34)}…
            </button>
          ))}
        </div>
        <div className="mt-2 flex gap-2">
          <input
            className="flex-1 rounded-full border border-wine/15 px-4 py-2.5 text-sm"
            placeholder="Responder"
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && say(text)}
          />
          <button type="button" onClick={() => say(text)} className={btnWine}>
            Enviar
          </button>
        </div>
      </Card>
    </div>
  );
}

function Agenda({ me, mine, editMe, flash }: { me: Vendor; mine: Thread[]; editMe: (p: MarketState["vendorEdits"][string]) => void; flash: (s: string) => void }) {
  const [d, setD] = useState("");
  const booked = mine.filter((t) => signed(t) && t.date).map((t) => t.date);
  const all = [...new Set([...me.blockedDates, ...booked])].sort();
  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
      <Card>
        <p className="font-serif text-2xl italic text-wine">Datas ocupadas</p>
        <p className="text-sm text-wine/60">Data ocupada some da busca dos casais naquela data. Contrato assinado bloqueia sozinho.</p>
        <div className="mt-3 flex gap-2">
          <input type="date" className="flex-1 rounded-xl border border-wine/15 px-3 py-2.5" value={d} onChange={(e) => setD(e.target.value)} />
          <button
            type="button"
            disabled={!d}
            onClick={() => {
              editMe({ blockedDates: [...new Set([...me.blockedDates, d])] });
              setD("");
              flash("Data bloqueada.");
            }}
            className={btnWine}
          >
            Bloquear
          </button>
        </div>
        <ul className="mt-4 divide-y divide-wine/10">
          {all.map((x) => (
            <li key={x} className="flex items-center justify-between py-2 text-sm">
              <span className="text-wine">{x}</span>
              {booked.includes(x) ? (
                <span className="text-xs font-semibold text-sage">contrato</span>
              ) : (
                <button type="button" onClick={() => editMe({ blockedDates: me.blockedDates.filter((y) => y !== x) })} className="text-xs text-wine/60 underline">
                  liberar
                </button>
              )}
            </li>
          ))}
          {!all.length ? <li className="py-2 text-sm text-wine/50">Agenda livre.</li> : null}
        </ul>
      </Card>
      <Card>
        <p className="font-serif text-2xl italic text-wine">Google Agenda</p>
        <p className="mt-1 text-sm text-wine/60">Sincronizar a agenda evita pedido em data ocupada. Precisa da conta Google conectada no servidor.</p>
        <button type="button" disabled className={`mt-3 ${btnLine}`}>
          Conectar (em breve)
        </button>
      </Card>
    </div>
  );
}

function Pacotes({ me, editMe, flash }: { me: Vendor; editMe: (p: MarketState["vendorEdits"][string]) => void; flash: (s: string) => void }) {
  const [draft, setDraft] = useState<Pkg[]>(me.packages);
  const set = (i: number, patch: Partial<Pkg>) => setDraft(draft.map((p, j) => (j === i ? { ...p, ...patch } : p)));
  return (
    <div className="space-y-4">
      <Card>
        <p className="font-serif text-2xl italic text-wine">Como seu preço aparece</p>
        <div className="mt-3 flex flex-wrap gap-2">
          {(["completo", "a_partir"] as const).map((k) => (
            <button key={k} type="button" onClick={() => editMe({ pricing: k })} className={me.pricing === k ? btnWine : btnLine}>
              {k === "completo" ? "Preço completo" : "Só “a partir de”"}
            </button>
          ))}
        </div>
        <p className="mt-2 text-sm text-wine/60">Preço completo aparece antes na busca. O casal vê o total já calculado para o número de convidados.</p>
      </Card>
      {draft.map((p, i) => (
        <Card key={p.id}>
          <div className="grid grid-cols-1 gap-2 md:grid-cols-4">
            <label className="text-xs text-wine/60 md:col-span-2">
              Nome
              <input className={field} value={p.name} onChange={(e) => set(i, { name: e.target.value })} />
            </label>
            <label className="text-xs text-wine/60">
              Cobrança
              <select className={field} value={p.unit} onChange={(e) => set(i, { unit: e.target.value as PriceUnit })}>
                <option value="fixo">Pacote fixo</option>
                <option value="por_pessoa">Por pessoa</option>
                <option value="por_hora">Por hora</option>
              </select>
            </label>
            <label className="text-xs text-wine/60">
              Preço (R$)
              <input type="number" className={field} value={p.price} onChange={(e) => set(i, { price: Number(e.target.value) || 0 })} />
            </label>
            <label className="text-xs text-wine/60">
              Mín. convidados
              <input type="number" className={field} value={p.minGuests ?? ""} onChange={(e) => set(i, { minGuests: Number(e.target.value) || undefined })} />
            </label>
            <label className="text-xs text-wine/60">
              Máx. convidados
              <input type="number" className={field} value={p.maxGuests ?? ""} onChange={(e) => set(i, { maxGuests: Number(e.target.value) || undefined })} />
            </label>
            <label className="text-xs text-wine/60 md:col-span-2">
              Inclui (separe por vírgula)
              <input className={field} value={p.includes.join(", ")} onChange={(e) => set(i, { includes: e.target.value.split(",").map((x) => x.trim()).filter(Boolean) })} />
            </label>
          </div>
          <button type="button" onClick={() => setDraft(draft.filter((_, j) => j !== i))} className="mt-2 text-xs text-wine/60 underline">
            Remover pacote
          </button>
        </Card>
      ))}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setDraft([...draft, { id: newId("pkg"), name: "Novo pacote", unit: "fixo", price: 0, includes: [] }])}
          className={btnLine}
        >
          Adicionar pacote
        </button>
        <button
          type="button"
          onClick={() => {
            editMe({ packages: draft.filter((p) => p.name.trim() && p.price > 0) });
            flash("Pacotes salvos. A vitrine já mostra os novos preços.");
          }}
          className={btnGold}
        >
          Salvar pacotes
        </button>
      </div>
    </div>
  );
}

function Recebimentos({ mine }: { mine: Thread[] }) {
  const rows = mine.filter(signed).flatMap((t) => (t.contract?.installments ?? []).map((i) => ({ t, i })));
  const gross = rows.reduce((s, r) => s + r.i.amount, 0);
  const got = rows.filter((r) => r.i.paid).reduce((s, r) => s + r.i.amount, 0);
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {[
          ["Contratado", money(gross)],
          ["Recebido (líquido)", money(got * (1 - COMMISSION))],
          ["A receber (líquido)", money((gross - got) * (1 - COMMISSION))],
          ["Comissão total", money(gross * COMMISSION)],
        ].map(([k, val]) => (
          <Card key={k}>
            <p className="text-xs text-wine/50">{k}</p>
            <p className="font-serif text-2xl text-wine">{val}</p>
          </Card>
        ))}
      </div>
      <Card>
        <p className="font-serif text-2xl italic text-wine">Parcelas</p>
        {rows.length ? (
          <ul className="mt-3 divide-y divide-wine/10 text-sm">
            {rows
              .sort((a, b) => a.i.due.localeCompare(b.i.due))
              .map(({ t, i }) => (
                <li key={`${t.id}-${i.n}`} className="flex items-center justify-between gap-3 py-2">
                  <span className="text-wine/80">
                    {t.date || "sem data"} · {i.n === 0 ? "sinal" : `parcela ${i.n}`} · vence {i.due}
                  </span>
                  <span className={i.paid ? "font-semibold text-sage" : "text-wine"}>
                    {money2(i.amount * (1 - COMMISSION))} {i.paid ? "recebido" : "a receber"}
                  </span>
                </li>
              ))}
          </ul>
        ) : (
          <p className="mt-2 text-sm text-wine/60">Sem contratos assinados ainda.</p>
        )}
      </Card>
      <Card>
        <p className="font-serif text-2xl italic text-wine">Antecipar recebíveis</p>
        <p className="mt-1 text-sm text-wine/60">Receber hoje as parcelas futuras. Depende de parceiro financeiro e análise de crédito; taxa só com o parceiro definido.</p>
        <Link href="/servicos#antecipar" className={`mt-3 inline-block ${btnLine}`}>
          Entrar na lista
        </Link>
      </Card>
    </div>
  );
}

function Desempenho({ me, mine }: { me: Vendor; mine: Thread[] }) {
  const replies = mine
    .map((t) => {
      const first = t.messages.find((x) => x.from === "fornecedor");
      return first ? (new Date(first.at).getTime() - new Date(t.createdAt).getTime()) / 36e5 : null;
    })
    .filter((x): x is number => x != null);
  const avg = replies.length ? replies.reduce((s, x) => s + x, 0) / replies.length : null;
  const proposals = mine.filter((t) => t.proposal).length;
  const closed = mine.filter(signed).length;
  const revenue = mine.filter(signed).reduce((s, t) => s + contractTotal(t), 0);
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
        {[
          ["Pedidos", String(mine.length)],
          ["Propostas", String(proposals)],
          ["Contratos", String(closed)],
          ["Pedido → contrato", mine.length ? `${Math.round((closed / mine.length) * 100)}%` : "—"],
          ["Resposta média", avg == null ? "—" : avg < 1 ? "menos de 1h" : `${avg.toFixed(1)}h`],
          ["Vendido pela plataforma", money(revenue)],
        ].map(([k, val]) => (
          <Card key={k}>
            <p className="text-xs text-wine/50">{k}</p>
            <p className="font-serif text-2xl text-wine">{val}</p>
          </Card>
        ))}
      </div>
      <Card>
        <p className="font-serif text-2xl italic text-wine">Como você sobe na busca</p>
        <p className="mt-1 text-sm text-wine/70">Ninguém paga para ficar em primeiro. A ordem vem de:</p>
        <ul className="mt-2 list-inside list-disc space-y-1 text-sm text-wine/80">
          <li>Preço completo na vitrine {me.pricing === "completo" ? "✓" : "(você mostra só “a partir de”)"}</li>
          <li>Responder em até 24h {me.responseHours <= 24 ? "✓" : ""}</li>
          <li>
            Avaliações de quem contratou <Stars value={avgStars(me)} count={me.reviews.length} />
          </li>
          <li>Selo verificado {me.verified ? "✓" : "(pendente: CNPJ e 3 casamentos com contato)"}</li>
        </ul>
        <p className="mt-2 text-xs text-wine/50">Os números acima vêm só dos pedidos desta demonstração.</p>
      </Card>
    </div>
  );
}

function Pro({ me, editMe, flash }: { me: Vendor; editMe: (p: MarketState["vendorEdits"][string]) => void; flash: (s: string) => void }) {
  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
      <Card>
        <p className="text-xs uppercase tracking-wide text-wine/50">Grátis para sempre</p>
        <p className="font-serif text-3xl text-wine">R$ 0</p>
        <ul className="mt-3 space-y-1 text-sm text-wine/80">
          <li>Vitrine com preço e agenda</li>
          <li>Pedidos e propostas</li>
          <li>Contrato e cobrança das parcelas pela plataforma</li>
          <li>Comissão de {Math.round(COMMISSION * 100)}% só quando fecha</li>
        </ul>
      </Card>
      <Card className="border border-[#c4a574]/60">
        <p className="text-xs uppercase tracking-wide text-wine/50">Pro · preço em teste</p>
        <p className="font-serif text-3xl text-wine">{money(PRO_PRICE)}/mês</p>
        <ul className="mt-3 space-y-1 text-sm text-wine/80">
          <li>Respostas prontas ilimitadas</li>
          <li>CRM com lembrete de follow-up</li>
          <li>Modelos de contrato por categoria</li>
          <li>Relatórios de desempenho</li>
        </ul>
        <p className="mt-2 text-xs text-wine/50">Pro não compra posição na busca.</p>
        <button
          type="button"
          onClick={() => {
            editMe({ pro: !me.pro });
            flash(me.pro ? "Voltou para o plano grátis." : "Pro ativado (demonstração, sem cobrança).");
          }}
          className={`mt-4 ${me.pro ? btnLine : btnGold}`}
        >
          {me.pro ? "Cancelar Pro" : "Assinar Pro"}
        </button>
      </Card>
    </div>
  );
}

export default function PainelFornecedorPage() {
  return (
    <Suspense>
      <Painel />
    </Suspense>
  );
}
