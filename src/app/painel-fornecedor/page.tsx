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
import { Card, MarketShell, PageTitle, Stars, btnGold, btnLine, btnWine, field, useMarket, useToast, type MarketAction } from "@/components/market/ui";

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
  const { m, persist, ready, remote, act, refresh, postJson } = useMarket();
  const { flash, node } = useToast();
  const [tab, setTab] = useState<Tab>("pedidos");
  const [openThread, setOpenThread] = useState<string | null>(sp.get("t"));

  useEffect(() => {
    const v = sp.get("v");
    if (ready && v && v !== m.actingVendorId) persist({ ...m, actingVendorId: v });
    // só quando a página abre com ?v=
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready]);

  // Quem tem vitrine de verdade vê só a sua. Os outros veem os fornecedores de exemplo.
  const vendors = allVendors(m).filter((v) => (remote.myVendorId ? v.id === remote.myVendorId : !v.remote));
  const me = vendors.find((v) => v.id === m.actingVendorId) ?? vendors[0];
  const mine = m.threads.filter((t) => t.vendorId === me.id);

  const updateThread = (t: Thread, patch: Partial<Thread>, action?: MarketAction) => {
    if (t.remote) {
      if (action) void act(t.id, action).then((err) => err && flash(err));
      return;
    }
    persist({ ...m, threads: m.threads.map((x) => (x.id === t.id ? { ...x, ...patch } : x)) });
  };

  const editMe = (patch: MarketState["vendorEdits"][string]) => {
    if (me.remote) {
      const rest = { ...patch };
      delete rest.pro;
      void postJson("/api/market/vendor", rest).then(async (r) => {
        if (!r.ok) flash(r.error ?? "Não deu certo. Tente de novo.");
        await refresh();
      });
      return;
    }
    persist({ ...m, vendorEdits: { ...m.vendorEdits, [me.id]: { ...(m.vendorEdits[me.id] ?? {}), ...patch } } });
  };

  if (!ready) return <MarketShell role="fornecedor"><p className="pt-10 text-wine/60">Carregando…</p></MarketShell>;

  return (
    <MarketShell role="fornecedor">
      {node}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <PageTitle title={me.name} sub="Pedidos de orçamento, agenda, contratos e recebimentos da sua empresa." />
        {me.remote ? (
          <Link href={`/fornecedores/perfil?id=${me.id}`} className={btnLine}>
            Ver minha vitrine
          </Link>
        ) : (
        <label className="text-xs text-wine/60">
          Ver o painel de outro fornecedor (demonstração)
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
        )}
      </div>
      {remote.online && !me.remote ? (
        <Card className="mt-4">
          <p className="text-sm text-wine/80">
            Este é um painel de exemplo, com fornecedores fictícios.{" "}
            {remote.user ? (
              <Link href="/painel-fornecedor/cadastro" className="font-semibold underline">
                Criar minha vitrine de verdade
              </Link>
            ) : (
              <>
                <Link href="/login?redirect=/painel-fornecedor" className="font-semibold underline">
                  Entrar
                </Link>{" "}
                ou{" "}
                <Link href="/painel-fornecedor/cadastro" className="font-semibold underline">
                  criar minha vitrine
                </Link>
              </>
            )}
            .
          </p>
        </Card>
      ) : null}

      <div className="mt-5 flex gap-2 overflow-x-auto pb-1">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`shrink-0 rounded-lg px-4 py-2 text-sm ${tab === t.id ? "bg-wine font-semibold text-white" : "bg-white text-wine/80 shadow-sm"}`}
          >
            {t.label}
            {t.id === "pedidos" && mine.filter((x) => x.status === "pedido").length ? (
              <span className="ml-1 rounded-full bg-accent px-1.5 text-[11px] text-wine">{mine.filter((x) => x.status === "pedido").length}</span>
            ) : null}
          </button>
        ))}
      </div>

      <div className="mt-5">
        {tab === "pedidos" && <Pedidos me={me} mine={mine} open={openThread} setOpen={setOpenThread} updateThread={updateThread} flash={flash} />}
        {tab === "agenda" && <Agenda me={me} mine={mine} editMe={editMe} flash={flash} />}
        {tab === "pacotes" && <Pacotes me={me} editMe={editMe} flash={flash} />}
        {tab === "recebimentos" && (
          <>
            {me.remote ? <ContaRecebimento me={me} payments={remote.payments} postJson={postJson} refresh={refresh} flash={flash} /> : null}
            <Recebimentos mine={mine} />
          </>
        )}
        {tab === "desempenho" && <Desempenho me={me} mine={mine} />}
        {tab === "pro" && <Pro me={me} editMe={editMe} flash={flash} payments={remote.payments} postJson={postJson} refresh={refresh} />}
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
  updateThread: (t: Thread, patch: Partial<Thread>, action?: MarketAction) => void;
  flash: (s: string) => void;
}) {
  if (!mine.length) {
    return (
      <Card>
        <p className="text-wine/70">Nenhum pedido de orçamento ainda.</p>
        <p className="mt-2 text-sm text-wine/60">
          Para testar, entre como casal, procure <strong>{me.name}</strong> na busca e peça um orçamento.
        </p>
        <Link href={`/fornecedores/perfil?id=${me.id}`} className={`mt-3 inline-block ${btnGold}`}>
          Ver minha vitrine como o casal vê
        </Link>
      </Card>
    );
  }
  const columns: { label: string; items: Thread[] }[] = [
    { label: "Novos pedidos", items: mine.filter((t) => t.status === "pedido") },
    { label: "Proposta enviada ou visita", items: mine.filter((t) => t.status === "proposta" || t.status === "visita") },
    { label: "Contrato", items: mine.filter((t) => t.status === "contrato") },
    { label: "Encerrados", items: mine.filter((t) => t.status === "recusado") },
  ];
  const current = mine.find((t) => t.id === open);
  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-[.9fr_1.1fr]">
      <div className="space-y-5">
        {columns.map((c) => (
          <div key={c.label}>
            <p className="text-xs text-wine/50">
              {c.label} ({c.items.length})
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
                    {t.budget ? `Orçamento do casal: ${money(t.budget)}. ` : ""}Seu menor pacote: {money(fromPrice(me, t.guests))}.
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
      {current ? <Responder key={current.id} me={me} t={current} updateThread={updateThread} flash={flash} /> : <Card><p className="text-wine/60">Escolha um pedido na lista para responder.</p></Card>}
    </div>
  );
}

const QUICK = [
  "Olá! Obrigado pelo contato. Envio a proposta ainda hoje.",
  "A data está livre. Vocês querem marcar uma visita?",
  "Conseguimos ajustar o pacote ao orçamento de vocês.",
];

function Responder({ me, t, updateThread, flash }: { me: Vendor; t: Thread; updateThread: (t: Thread, patch: Partial<Thread>, action?: MarketAction) => void; flash: (s: string) => void }) {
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
    updateThread(t, { messages: [...t.messages, { from: "fornecedor", text: msg.trim(), at: nowIso() }] }, { type: "message", text: msg.trim() });
    setText("");
  };

  const propose = () => {
    if (!pkg || total <= 0) return;
    updateThread(t, {
      status: t.status === "visita" ? "visita" : "proposta",
      proposal: { packageId: pkg.id, total, validUntil: addDays(nowIso(), 15), depositPct: deposit / 100, installments: parts, note },
      messages: [...t.messages, { from: "fornecedor", text: `Proposta enviada: ${pkg.name}, ${money(total)}.`, at: nowIso() }],
    }, { type: "propose", packageId: pkg.id, total, depositPct: deposit / 100, installments: parts, note });
    flash("Proposta enviada ao casal.");
  };

  const signVendor = () => {
    if (!t.contract) return;
    const c = { ...t.contract, signedVendor: me.name };
    if (c.signedCouple) c.signedAt = nowIso();
    updateThread(t, { contract: c, messages: [...t.messages, { from: "sistema", text: `Contrato assinado por ${me.name}.`, at: nowIso() }] }, { type: "sign" });
    flash(c.signedCouple ? "Contrato assinado pelos dois lados. As parcelas começam a ser cobradas." : "Contrato assinado. Falta a assinatura do casal.");
  };

  return (
    <div className="space-y-4">
      <Card>
        <p className="text-sm font-semibold text-wine">Pedido</p>
        <p className="font-display text-2xl text-wine">
          {t.guests} convidados, {t.date ? t.date.split("-").reverse().join("/") : "sem data"}
        </p>
        {t.style ? <p className="text-sm text-wine/70">Estilo: {t.style}</p> : null}
        {t.budget ? (
          <p className={`mt-2 rounded-xl p-3 text-sm ${fits === false ? "bg-cream text-wine" : "bg-cream text-wine/80"}`}>
            O casal reservou {money(t.budget)} para {categoryOf(me.category).label.toLowerCase()}. Sua proposta está em {money(total)}
            {fits === false ? ", acima do previsto por eles" : ""}.
          </p>
        ) : null}
      </Card>

      {(t.status === "pedido" || t.status === "proposta" || t.status === "visita") && (
        <Card>
          <p className="text-sm font-semibold text-wine">{t.proposal ? "Atualizar proposta" : "Montar proposta"}</p>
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
                  {p.name}, {money(p.price)} {unitLabel(p)}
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
            Se o contrato for fechado, você recebe {money(total * (1 - COMMISSION))} ({Math.round(COMMISSION * 100)}% de comissão = {money(total * COMMISSION)}). Se não fechar, não paga nada.
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" onClick={propose} className={btnGold}>
              Enviar proposta
            </button>
            {t.status !== "visita" ? (
              <button
                type="button"
                onClick={() => updateThread(t, { status: "visita", messages: [...t.messages, { from: "fornecedor", text: "Podemos marcar uma visita ou degustação. Qual horário fica bom para vocês?", at: nowIso() }] }, { type: "visit" })}
                className={btnLine}
              >
                Convidar para visita ou degustação
              </button>
            ) : null}
            <button
              type="button"
              onClick={() => updateThread(t, { status: "recusado", messages: [...t.messages, { from: "fornecedor", text: "Infelizmente não conseguimos atender este pedido.", at: nowIso() }] }, { type: "refuse" })}
              className={btnLine}
            >
              Recusar pedido
            </button>
          </div>
        </Card>
      )}

      {t.status === "contrato" && t.contract ? (
        <Card>
          <p className="text-sm font-semibold text-wine">Contrato</p>
          <p className="text-sm text-wine/80">
            Casal: {t.contract.signedCouple ? `assinado por ${t.contract.signedCouple}` : "pendente"}. Você: {t.contract.signedVendor ? "assinado" : "pendente"}.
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
            Ver como o casal vê (demonstração)
          </Link>
        </Card>
      ) : null}

      <Card>
        <p className="text-sm font-semibold text-wine">Conversa</p>
        <div className="mt-2 max-h-64 space-y-2 overflow-auto">
          {t.messages.map((msg, i) => (
            <div
              key={i}
              className={`max-w-[85%] rounded-2xl px-3 py-2 text-sm ${
                msg.from === "fornecedor" ? "ml-auto bg-wine text-white" : msg.from === "casal" ? "bg-cream text-wine" : "mx-auto bg-cream text-center text-xs text-wine/70"
              }`}
            >
              {msg.text}
            </div>
          ))}
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          {QUICK.map((q) => (
            <button key={q} type="button" onClick={() => say(q)} className="rounded-full bg-cream px-3 py-1.5 text-xs text-wine">
              {q}
            </button>
          ))}
        </div>
        <div className="mt-2 flex gap-2">
          <input
            className="flex-1 rounded-full border border-wine/15 px-4 py-2.5 text-sm"
            placeholder="Escrever resposta"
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
        <p className="font-display text-2xl text-wine">Datas ocupadas</p>
        <p className="text-sm text-wine/60">Nas datas bloqueadas, sua vitrine não aparece para casais que buscam aquele dia. Quando um contrato é assinado, a data é bloqueada automaticamente.</p>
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
            Bloquear data
          </button>
        </div>
        <ul className="mt-4 divide-y divide-wine/10">
          {all.map((x) => (
            <li key={x} className="flex items-center justify-between py-2 text-sm">
              <span className="text-wine">{x}</span>
              {booked.includes(x) ? (
                <span className="text-xs font-semibold text-sage">com contrato</span>
              ) : (
                <button type="button" onClick={() => editMe({ blockedDates: me.blockedDates.filter((y) => y !== x) })} className="text-xs text-wine/60 underline">
                  desbloquear
                </button>
              )}
            </li>
          ))}
          {!all.length ? <li className="py-2 text-sm text-wine/50">Nenhuma data bloqueada.</li> : null}
        </ul>
      </Card>
      <Card>
        <p className="font-display text-2xl text-wine">Google Agenda</p>
        <p className="mt-1 text-sm text-wine/60">Com a agenda sincronizada, você não recebe pedido para dia em que já tem compromisso. Ainda não está disponível.</p>
        <button type="button" disabled className={`mt-3 ${btnLine}`}>
          Conectar Google Agenda (em breve)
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
        <p className="font-display text-2xl text-wine">Como seu preço aparece</p>
        <div className="mt-3 flex flex-wrap gap-2">
          {(["completo", "a_partir"] as const).map((k) => (
            <button key={k} type="button" onClick={() => editMe({ pricing: k })} className={me.pricing === k ? btnWine : btnLine}>
              {k === "completo" ? "Mostrar preço completo" : "Mostrar só o preço inicial"}
            </button>
          ))}
        </div>
        <p className="mt-2 text-sm text-wine/60">Vitrines com preço completo aparecem antes na busca, e o casal já vê o total para o número de convidados dele.</p>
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
              Mínimo de convidados
              <input type="number" className={field} value={p.minGuests ?? ""} onChange={(e) => set(i, { minGuests: Number(e.target.value) || undefined })} />
            </label>
            <label className="text-xs text-wine/60">
              Máximo de convidados
              <input type="number" className={field} value={p.maxGuests ?? ""} onChange={(e) => set(i, { maxGuests: Number(e.target.value) || undefined })} />
            </label>
            <label className="text-xs text-wine/60 md:col-span-2">
              O que inclui (separe por vírgula)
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
            flash("Pacotes salvos. A vitrine já mostra os preços novos.");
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
          ["Recebido, já sem comissão", money(got * (1 - COMMISSION))],
          ["A receber, já sem comissão", money((gross - got) * (1 - COMMISSION))],
          ["Comissão da plataforma", money(gross * COMMISSION)],
        ].map(([k, val]) => (
          <Card key={k}>
            <p className="text-xs text-wine/50">{k}</p>
            <p className="font-display text-2xl text-wine">{val}</p>
          </Card>
        ))}
      </div>
      <Card>
        <p className="font-display text-2xl text-wine">Parcelas</p>
        {rows.length ? (
          <ul className="mt-3 divide-y divide-wine/10 text-sm">
            {rows
              .sort((a, b) => a.i.due.localeCompare(b.i.due))
              .map(({ t, i }) => (
                <li key={`${t.id}-${i.n}`} className="flex items-center justify-between gap-3 py-2">
                  <span className="text-wine/80">
                    {i.n === 0 ? "Sinal" : `Parcela ${i.n}`} do casamento de {t.date ? t.date.split("-").reverse().join("/") : "data a definir"}, vence em {i.due.split("-").reverse().join("/")}
                  </span>
                  <span className={i.paid ? "font-semibold text-sage" : "text-wine"}>
                    {money2(i.amount * (1 - COMMISSION))} {i.paid ? "recebido" : "a receber"}
                  </span>
                </li>
              ))}
          </ul>
        ) : (
          <p className="mt-2 text-sm text-wine/60">Nenhum contrato assinado ainda.</p>
        )}
      </Card>
      <Card>
        <p className="font-display text-2xl text-wine">Antecipar recebíveis</p>
        <p className="mt-1 text-sm text-wine/60">Receber hoje o valor das parcelas futuras. Ainda não está disponível: depende de um parceiro financeiro, e a taxa só será informada quando o parceiro estiver definido.</p>
        <Link href="/servicos#antecipar" className={`mt-3 inline-block ${btnLine}`}>
          Avisar quando estiver disponível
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
          ["Pedidos que viraram contrato", mine.length ? `${Math.round((closed / mine.length) * 100)}%` : "sem dados"],
          ["Tempo médio de resposta", avg == null ? "sem dados" : avg < 1 ? "menos de 1h" : `${avg.toFixed(1)}h`],
          ["Vendido pela plataforma", money(revenue)],
        ].map(([k, val]) => (
          <Card key={k}>
            <p className="text-xs text-wine/50">{k}</p>
            <p className="font-display text-2xl text-wine">{val}</p>
          </Card>
        ))}
      </div>
      <Card>
        <p className="font-display text-2xl text-wine">Como a ordem da busca é definida</p>
        <p className="mt-1 text-sm text-wine/70">Não é possível pagar para aparecer primeiro. A ordem depende de quatro pontos:</p>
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

type PostJson = ReturnType<typeof useMarket>["postJson"];

/** Conta onde o fornecedor recebe: subconta no Asaas. Só aparece para vitrine de verdade. */
function ContaRecebimento({
  me,
  payments,
  postJson,
  refresh,
  flash,
}: {
  me: Vendor;
  payments: boolean;
  postJson: PostJson;
  refresh: () => Promise<void>;
  flash: (s: string) => void;
}) {
  const [f, setF] = useState({
    email: "",
    mobilePhone: "",
    incomeValue: 0,
    companyType: "MEI" as "MEI" | "LIMITED" | "INDIVIDUAL" | "ASSOCIATION",
    postalCode: "",
    address: "",
    addressNumber: "",
    province: "",
  });
  const [busy, setBusy] = useState(false);
  if (me.canReceive) {
    return (
      <Card className="mb-4">
        <p className="text-sm font-semibold text-sage">Conta de recebimento ligada</p>
        <p className="mt-1 text-sm text-wine/70">
          As parcelas pagas pelos casais caem na sua conta no Asaas, já sem a comissão. Para sacar, termine o cadastro pelo e-mail que o Asaas mandou.
        </p>
      </Card>
    );
  }
  if (!payments) {
    return (
      <Card className="mb-4">
        <p className="text-sm text-wine/80">Os pagamentos pelo site ainda não foram ligados. Quando ligarmos, você cadastra aqui a conta onde recebe as parcelas.</p>
      </Card>
    );
  }
  const set = (patch: Partial<typeof f>) => setF({ ...f, ...patch });
  const save = async () => {
    setBusy(true);
    const r = await postJson("/api/market/vendor/payout", f);
    setBusy(false);
    if (!r.ok) return flash(r.error ?? "Não deu certo.");
    await refresh();
    flash("Conta criada. O Asaas vai mandar um e-mail para você terminar o cadastro.");
  };
  return (
    <Card className="mb-4">
      <p className="font-display text-2xl text-wine">Conta para receber as parcelas</p>
      <p className="mt-1 text-sm text-wine/70">
        Criamos uma conta sua no Asaas, com o CNPJ da vitrine. Cada parcela paga cai lá direto, já sem a comissão de {Math.round(COMMISSION * 100)}%.
      </p>
      <div className="mt-3 grid grid-cols-1 gap-2 md:grid-cols-2">
        <label className="text-xs text-wine/60">
          E-mail da empresa
          <input type="email" className={field} value={f.email} onChange={(e) => set({ email: e.target.value })} />
        </label>
        <label className="text-xs text-wine/60">
          Celular com DDD
          <input inputMode="tel" className={field} value={f.mobilePhone} onChange={(e) => set({ mobilePhone: e.target.value })} />
        </label>
        <label className="text-xs text-wine/60">
          Faturamento por mês (R$)
          <input type="number" className={field} value={f.incomeValue || ""} onChange={(e) => set({ incomeValue: Number(e.target.value) || 0 })} />
        </label>
        <label className="text-xs text-wine/60">
          Tipo de empresa
          <select className={field} value={f.companyType} onChange={(e) => set({ companyType: e.target.value as typeof f.companyType })}>
            <option value="MEI">MEI</option>
            <option value="LIMITED">Limitada (Ltda)</option>
            <option value="INDIVIDUAL">Individual</option>
            <option value="ASSOCIATION">Associação</option>
          </select>
        </label>
        <label className="text-xs text-wine/60">
          CEP
          <input inputMode="numeric" className={field} value={f.postalCode} onChange={(e) => set({ postalCode: e.target.value })} />
        </label>
        <label className="text-xs text-wine/60">
          Bairro
          <input className={field} value={f.province} onChange={(e) => set({ province: e.target.value })} />
        </label>
        <label className="text-xs text-wine/60">
          Rua
          <input className={field} value={f.address} onChange={(e) => set({ address: e.target.value })} />
        </label>
        <label className="text-xs text-wine/60">
          Número
          <input className={field} value={f.addressNumber} onChange={(e) => set({ addressNumber: e.target.value })} />
        </label>
      </div>
      <button type="button" onClick={() => void save()} disabled={busy} className={`mt-4 ${btnGold}`}>
        {busy ? "Criando…" : "Criar conta de recebimento"}
      </button>
    </Card>
  );
}

function Pro({
  me,
  editMe,
  flash,
  payments,
  postJson,
  refresh,
}: {
  me: Vendor;
  editMe: (p: MarketState["vendorEdits"][string]) => void;
  flash: (s: string) => void;
  payments: boolean;
  postJson: PostJson;
  refresh: () => Promise<void>;
}) {
  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
      <Card>
        <p className="text-sm font-semibold text-wine">Plano grátis</p>
        <p className="font-display text-3xl text-wine">R$ 0</p>
        <ul className="mt-3 space-y-1 text-sm text-wine/80">
          <li>Vitrine com preço e agenda</li>
          <li>Pedidos e propostas</li>
          <li>Contrato e cobrança das parcelas pela plataforma</li>
          <li>Comissão de {Math.round(COMMISSION * 100)}% só quando fecha</li>
        </ul>
      </Card>
      <Card className="border border-accent-ink/60">
        <p className="text-sm font-semibold text-wine">Plano Pro (preço em teste)</p>
        <p className="font-display text-3xl text-wine">{money(PRO_PRICE)}/mês</p>
        <ul className="mt-3 space-y-1 text-sm text-wine/80">
          <li>Respostas prontas ilimitadas</li>
          <li>Lembretes para retomar pedidos sem resposta</li>
          <li>Modelos de contrato por categoria</li>
          <li>Relatórios de desempenho</li>
        </ul>
        <p className="mt-2 text-xs text-wine/60">O Pro não muda a posição na busca.</p>
        <button
          type="button"
          onClick={() => {
            if (me.remote) {
              if (!payments) {
                flash("A assinatura do Plano Pro ainda não está ligada. Avisamos quando abrir.");
                return;
              }
              void postJson("/api/market/vendor/pro", { action: me.pro ? "cancel" : "subscribe" }).then(async (r) => {
                await refresh();
                if (!r.ok) return flash(r.error ?? "Não deu certo.");
                if (r.url) {
                  window.open(r.url, "_blank", "noopener");
                  flash("Cobrança aberta em outra aba. O Pro liga quando o Asaas confirmar o pagamento.");
                } else flash(me.pro ? "Plano grátis ativado. A assinatura foi cancelada." : "Assinatura criada.");
              });
              return;
            }
            editMe({ pro: !me.pro });
            flash(me.pro ? "Plano grátis ativado." : "Plano Pro ativado (demonstração, nada foi cobrado).");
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
