"use client";

import Link from "next/link";
import { useState } from "react";
import { whatsappShareUrl } from "@/lib/assets";
import { categoryOf, hiredThreads, vendorById } from "@/lib/marketplace";
import { Card, MarketShell, PageTitle, btnGold, btnLine, btnWine, useMarket, useToast } from "@/components/market/ui";

export default function DiaDPage() {
  const { m, persist, plan, ready } = useMarket();
  const { flash, node } = useToast();
  const [row, setRow] = useState({ time: "", what: "", who: "" });
  const [q, setQ] = useState("");

  if (!ready) return <MarketShell role="casal"><p className="pt-10 text-wine/60">Carregando…</p></MarketShell>;

  const items = [...m.dayPlan].sort((a, b) => a.time.localeCompare(b.time));
  const confirmed = plan.guests.filter((g) => g.status === "confirmed");
  const shown = confirmed.filter((g) => g.name.toLowerCase().includes(q.toLowerCase()));
  const heads = confirmed.reduce((s, g) => s + Math.max(1, g.partySize), 0);
  const arrived = confirmed.filter((g) => m.checkins.includes(g.id)).reduce((s, g) => s + Math.max(1, g.partySize), 0);
  const team = hiredThreads(m).map((t) => ({ t, v: vendorById(m, t.vendorId) })).filter((x) => x.v);
  const names = plan.p1 && plan.p2 ? `${plan.p1} & ${plan.p2}` : "o casamento";

  const shareText = [`Horários do casamento de ${names}, ${plan.date.split("-").reverse().join("/")}`, ...items.map((i) => `${i.time} ${i.what} (${i.who})`)].join("\n");

  const toggleItem = (idx: number) => {
    const target = items[idx];
    persist({ ...m, dayPlan: m.dayPlan.map((x) => (x === target ? { ...x, done: !x.done } : x)) });
  };

  return (
    <MarketShell role="casal">
      {node}
      <PageTitle title="Dia do casamento" sub={`Horários, equipe e chegada dos convidados${plan.date ? ` para ${plan.date.split("-").reverse().join("/")}` : ""}.`} />
      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="space-y-4">
          <Card>
            <p className="font-display text-2xl text-wine">Horários</p>
            <ul className="mt-2 divide-y divide-wine/10">
              {items.map((i, idx) => (
                <li key={`${i.time}-${i.what}`} className="flex items-center gap-3 py-2.5 text-sm">
                  <input type="checkbox" checked={i.done} onChange={() => toggleItem(idx)} aria-label={`Feito: ${i.what}`} />
                  <strong className="w-14 text-wine">{i.time}</strong>
                  <span className={i.done ? "text-wine/40 line-through" : "text-wine"}>{i.what}</span>
                  <span className="ml-auto text-xs text-wine/50">{i.who}</span>
                  <button
                    type="button"
                    onClick={() => persist({ ...m, dayPlan: m.dayPlan.filter((x) => x !== i) })}
                    className="text-xs text-wine/40 underline"
                  >
                    tirar
                  </button>
                </li>
              ))}
            </ul>
            <div className="mt-3 grid grid-cols-[72px_minmax(0,1fr)_minmax(0,1fr)_auto] gap-2">
              <input type="time" className="rounded-xl border border-wine/15 px-2 py-2 text-sm" value={row.time} onChange={(e) => setRow({ ...row, time: e.target.value })} />
              <input className="rounded-xl border border-wine/15 px-3 py-2 text-sm" placeholder="O que acontece" value={row.what} onChange={(e) => setRow({ ...row, what: e.target.value })} />
              <input className="rounded-xl border border-wine/15 px-3 py-2 text-sm" placeholder="Responsável" value={row.who} onChange={(e) => setRow({ ...row, who: e.target.value })} />
              <button
                type="button"
                onClick={() => {
                  if (!row.time || !row.what.trim()) return;
                  persist({ ...m, dayPlan: [...m.dayPlan, { ...row, what: row.what.trim(), done: false }] });
                  setRow({ time: "", what: "", who: "" });
                }}
                className={btnWine}
              >
                +
              </button>
            </div>
            <a href={whatsappShareUrl(shareText)} target="_blank" rel="noreferrer" className={`mt-4 inline-block ${btnGold}`}>
              Mandar horários no WhatsApp
            </a>
          </Card>

          <Card>
            <p className="font-display text-2xl text-wine">Fornecedores contratados</p>
            {team.length ? (
              <ul className="mt-2 divide-y divide-wine/10 text-sm">
                {team.map(({ t, v }) => (
                  <li key={t.id} className="flex items-center justify-between py-2">
                    <span>
                      <strong className="text-wine">{v!.name}</strong>
                      <span className="block text-xs text-wine/50">{categoryOf(v!.category).label}</span>
                    </span>
                    <Link href={`/contratos?t=${t.id}`} className="text-xs font-semibold text-wine underline">
                      falar
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-2 text-sm text-wine/60">
                Os fornecedores com contrato assinado aparecem aqui.{" "}
                <Link href="/fornecedores" className="underline">
                  Ver fornecedores
                </Link>
              </p>
            )}
          </Card>
        </div>

        <Card>
          <div className="flex items-baseline justify-between">
            <p className="font-display text-2xl text-wine">Chegada dos convidados</p>
            <p className="text-sm text-wine/70">
              {arrived} de {heads} já chegaram
            </p>
          </div>
          <p className="mt-1 text-sm text-wine/60">Quem estiver na recepção toca no nome de cada convidado que chegar.</p>
          <input className="mt-3 w-full rounded-full border border-wine/15 px-4 py-2.5 text-sm" placeholder="Buscar convidado" value={q} onChange={(e) => setQ(e.target.value)} />
          <ul className="mt-3 max-h-96 divide-y divide-wine/10 overflow-auto">
            {shown.map((g) => {
              const inside = m.checkins.includes(g.id);
              return (
                <li key={g.id}>
                  <button
                    type="button"
                    onClick={() => {
                      persist({ ...m, checkins: inside ? m.checkins.filter((x) => x !== g.id) : [...m.checkins, g.id] });
                      if (!inside) flash(`${g.name} chegou${g.table ? `. Mesa ${g.table}` : ""}.`);
                    }}
                    className="flex w-full items-center justify-between py-3 text-left text-sm"
                  >
                    <span>
                      <strong className={inside ? "text-sage" : "text-wine"}>{g.name}</strong>
                      <span className="block text-xs text-wine/50">
                        {Math.max(1, g.partySize)} pessoa(s){g.table ? `, mesa ${g.table}` : ""}
                        {g.meal ? `, ${g.meal}` : ""}
                      </span>
                    </span>
                    <span className={`rounded-full px-3 py-1 text-xs ${inside ? "bg-sage text-white" : "bg-cream text-wine/60"}`}>{inside ? "chegou" : "marcar chegada"}</span>
                  </button>
                </li>
              );
            })}
            {!confirmed.length ? (
              <li className="py-3 text-sm text-wine/60">
                Nenhum convidado confirmou presença ainda.{" "}
                <Link href="/planejar?porta=hoje" className="underline">
                  Ver convidados
                </Link>
              </li>
            ) : null}
          </ul>
          <button type="button" onClick={() => persist({ ...m, checkins: [] })} className={`mt-3 ${btnLine}`}>
            Limpar chegadas
          </button>
        </Card>
      </div>
    </MarketShell>
  );
}
