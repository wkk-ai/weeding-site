"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { savePlan, type PlanState } from "@/lib/planning";
import {
  CATEGORIES,
  PLANNER_REFERRAL,
  contractTotal,
  hiredCategories,
  hiredThreads,
  money,
  progressOf,
  vendorById,
  type PlannerCouple,
  newId,
} from "@/lib/marketplace";
import { Card, MarketShell, PageTitle, btnGold, btnLine, btnWine, field, useMarket, useToast } from "@/components/market/ui";

export default function AssessoriaPage() {
  const { m, persist, plan, ready } = useMarket();
  const { flash, node } = useToast();
  const [localPlan, setLocalPlan] = useState<PlanState | null>(null);
  const [sel, setSel] = useState<string>("meu");
  const [form, setForm] = useState({ names: "", date: "", city: "São Paulo", guests: 120 });
  const [newTask, setNewTask] = useState("");

  const p = localPlan ?? plan;
  const pr = useMemo(() => progressOf(m, p), [m, p]);
  const myHired = hiredCategories(m);
  const referral = hiredThreads(m).reduce((s, t) => s + contractTotal(t) * PLANNER_REFERRAL, 0);

  if (!ready) return <MarketShell role="assessoria"><p className="pt-10 text-wine/60">Carregando…</p></MarketShell>;

  const own = { id: "meu", names: p.p1 && p.p2 ? `${p.p1} & ${p.p2}` : "Casal deste aparelho", date: p.date, city: p.city, guests: p.guestsTarget, tasksOpen: pr.openTasks, hired: myHired, demo: false };
  const couples: PlannerCouple[] = [own, ...m.plannerCouples];
  const current = couples.find((c) => c.id === sel) ?? own;

  const writePlan = (next: PlanState) => {
    setLocalPlan(next);
    savePlan(next);
  };

  const add = () => {
    if (!form.names.trim()) {
      flash("Escreva o nome do casal.");
      return;
    }
    const c: PlannerCouple = { id: newId("c"), names: form.names.trim(), date: form.date, city: form.city, guests: form.guests, tasksOpen: 0, hired: [], demo: false };
    persist({ ...m, plannerCouples: [...m.plannerCouples, c] });
    setForm({ names: "", date: "", city: "São Paulo", guests: 120 });
    setSel(c.id);
    flash("Casal adicionado à carteira.");
  };

  return (
    <MarketShell role="assessoria">
      {node}
      <PageTitle title="Painel da assessoria" sub="Tarefas, fornecedores e roteiro do dia de cada casal que você atende. É grátis para assessorias." />
      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-[.9fr_1.1fr]">
        <div className="space-y-3">
          {couples
            .slice()
            .sort((a, b) => (a.date || "9999").localeCompare(b.date || "9999"))
            .map((c) => {
              const missing = CATEGORIES.filter((x) => x.phase === 2 && !c.hired.includes(x.id)).length;
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setSel(c.id)}
                  className={`block w-full rounded-2xl bg-white p-4 text-left shadow-sm ${sel === c.id ? "ring-2 ring-wine/30" : ""}`}
                >
                  <div className="flex items-center justify-between">
                    <strong className="text-wine">{c.names}</strong>
                    <span className="text-xs text-wine/50">{c.date || "sem data"}</span>
                  </div>
                  <p className="mt-1 text-xs text-wine/60">
                    {c.city}, {c.guests} convidados. {c.tasksOpen} tarefas abertas e {missing} dos 4 fornecedores principais por contratar.
                  </p>
                </button>
              );
            })}
          <Card>
            <p className="font-display text-xl text-wine">Adicionar casal</p>
            <input className={field} placeholder="Nomes do casal" value={form.names} onChange={(e) => setForm({ ...form, names: e.target.value })} />
            <div className="mt-2 grid grid-cols-3 gap-2">
              <input type="date" className={field} value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} />
              <input className={field} value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} />
              <input type="number" className={field} value={form.guests} onChange={(e) => setForm({ ...form, guests: Number(e.target.value) || 0 })} />
            </div>
            <button type="button" onClick={add} className={`mt-3 ${btnGold}`}>
              Adicionar
            </button>
          </Card>
        </div>

        <div className="space-y-4">
          <Card>
            <p className="text-xs text-wine/50">{current.city}, {current.date ? current.date.split("-").reverse().join("/") : "sem data"}</p>
            <p className="font-display text-3xl text-wine">{current.names}</p>
            {current.id !== "meu" ? (
              <p className="mt-2 text-sm text-wine/60">
                {current.demo ? "Casal de exemplo. " : ""}Na versão completa, o casal convida a assessoria por um link e os dados dele aparecem aqui.
              </p>
            ) : (
              <p className="mt-2 text-sm text-wine/60">Este é o casal salvo neste aparelho. A assessoria pode editar as tarefas, mas não vê a chave PIX nem os valores recebidos.</p>
            )}
            <div className="mt-3 flex flex-wrap gap-2">
              {CATEGORIES.map((c) => (
                <span key={c.id} className={`rounded-full px-3 py-1 text-xs ${current.hired.includes(c.id) ? "bg-sage text-white" : "bg-cream text-wine/60"}`}>
                  {c.label}
                </span>
              ))}
            </div>
          </Card>

          {current.id === "meu" ? (
            <>
              <Card>
                <p className="font-display text-2xl text-wine">Tarefas do casal</p>
                <ul className="mt-2 divide-y divide-wine/10">
                  {p.tasks.map((t) => (
                    <li key={t.id} className="flex items-center gap-3 py-2 text-sm">
                      <input
                        type="checkbox"
                        checked={t.done}
                        onChange={() => writePlan({ ...p, tasks: p.tasks.map((x) => (x.id === t.id ? { ...x, done: !x.done } : x)) })}
                      />
                      <span className={t.done ? "text-wine/40 line-through" : "text-wine"}>{t.title}</span>
                      <button
                        type="button"
                        onClick={() => writePlan({ ...p, tasks: p.tasks.filter((x) => x.id !== t.id) })}
                        className="ml-auto text-xs text-wine/50 underline"
                      >
                        tirar
                      </button>
                    </li>
                  ))}
                </ul>
                <div className="mt-2 flex gap-2">
                  <input className="flex-1 rounded-full border border-wine/15 px-4 py-2 text-sm" placeholder="Nova tarefa" value={newTask} onChange={(e) => setNewTask(e.target.value)} />
                  <button
                    type="button"
                    onClick={() => {
                      if (!newTask.trim()) return;
                      writePlan({ ...p, tasks: [...p.tasks, { id: newId("a"), title: newTask.trim(), hint: "Adicionada pela assessoria.", done: false }] });
                      setNewTask("");
                    }}
                    className={btnWine}
                  >
                    Adicionar
                  </button>
                </div>
              </Card>
              <Card>
                <p className="font-display text-2xl text-wine">Fornecedores do casal</p>
                <ul className="mt-2 space-y-1 text-sm">
                  {hiredThreads(m).map((t) => {
                    const v = vendorById(m, t.vendorId);
                    return (
                      <li key={t.id} className="flex justify-between text-wine/80">
                        <span>{v?.name}</span>
                        <span>{money(contractTotal(t))}</span>
                      </li>
                    );
                  })}
                  {!hiredThreads(m).length ? <li className="text-wine/50">Nenhum contrato assinado ainda.</li> : null}
                </ul>
                <div className="mt-3 flex flex-wrap gap-2">
                  <Link href="/fornecedores" className={btnLine}>
                    Indicar fornecedor
                  </Link>
                  <Link href="/dia-d" className={btnLine}>
                    Roteiro do dia
                  </Link>
                  <Link href="/planejar?porta=hoje" className={btnLine}>
                    Convidados e mesas
                  </Link>
                </div>
              </Card>
            </>
          ) : null}

          <Card>
            <p className="font-display text-2xl text-wine">Indicação</p>
            <p className="mt-1 text-sm text-wine/70">
              Quando um casal da carteira fecha fornecedor pela plataforma, a assessoria recebe {Math.round(PLANNER_REFERRAL * 100)}% do contrato
              (percentual em teste). Nesta demonstração, o valor é {money(referral)}.
            </p>
            <p className="mt-2 text-xs text-wine/50">A indicação aparece no contrato que o casal assina.</p>
          </Card>
        </div>
      </div>
    </MarketShell>
  );
}
