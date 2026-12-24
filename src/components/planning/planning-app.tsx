"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { asset, whatsappShareUrl } from "@/lib/assets";
import { cleanGuest, type PlanExtra } from "@/lib/plan-sync";
import { savePlanState, usePlan } from "@/lib/plan-store";
import { GuestList } from "@/components/planning/guest-list";
import { PlanNotice } from "@/components/planning/plan-notice";
import {
  COUPLE_SCREENS,
  RAIL_MORE,
  buffetOf,
  docsTaskTitle,
  demoPlan,
  estimatePerHead,
  faceFile,
  guestsToCsv,
  heads,
  money,
  monthsUntil,
  newGuest,
  nextAction,
  parseGuestCsv,
  type Face,
  type PlanGuest,
  type PlanScreen,
  type PlanState,
  type PlanTask,
  type Rite,
} from "@/lib/planning";

function fieldCls(bad: boolean, extra = "") {
  return `mt-1 w-full rounded-xl border px-4 py-3 ${bad ? "border-wine ring-2 ring-wine/30" : "border-wine/15"} ${extra}`;
}

const TABS: { id: PlanScreen; label: string }[] = [
  { id: "hoje", label: "Início" },
  { id: "site", label: "Site" },
  { id: "gente", label: "Convidados" },
  { id: "grana", label: "Orçamento" },
  { id: "mais", label: "Mais" },
];

const ASSESSOR_TABS: { id: PlanScreen; label: string }[] = [
  { id: "hoje", label: "Início" },
  { id: "gente", label: "Convidados" },
  { id: "tarefas", label: "Tarefas" },
  { id: "roteiro", label: "Roteiro" },
  { id: "assessora", label: "Resumo" },
];

const RAIL: { id: PlanScreen; label: string }[] = [
  { id: "hoje", label: "Início" },
  { id: "site", label: "Site" },
  { id: "gente", label: "Convidados" },
  { id: "grana", label: "Orçamento" },
  { id: "tarefas", label: "Tarefas" },
  { id: "mesas", label: "Mesas" },
  { id: "mais", label: "Mais" },
];

const ASSESSOR_RAIL: { id: PlanScreen; label: string }[] = [
  { id: "hoje", label: "Início" },
  { id: "gente", label: "Convidados" },
  { id: "tarefas", label: "Tarefas" },
  { id: "mesas", label: "Mesas" },
  { id: "roteiro", label: "Roteiro" },
];

const MAIS = new Set<PlanScreen>(["mais", "tarefas", "mesas", ...RAIL_MORE]);

function railOn(id: PlanScreen, screen: PlanScreen) {
  if (id === screen) return true;
  return id === "mais" && RAIL_MORE.includes(screen);
}

function namesOf(p: PlanState) {
  if (p.p1 && p.p2) return `${p.p1} & ${p.p2}`;
  return p.p1 || p.p2 || "Vocês";
}

export function PlanningApp({ start = "rua" }: { start?: PlanScreen }) {
  const { mode, plan: saved, extra } = usePlan();
  const account = mode === "account";
  const [chosen, setScreen] = useState<PlanScreen>(start);
  const [door, setDoor] = useState<"guest" | "couple" | "assessor">("couple");
  /** Cópia de exemplo para ver o site como convidado: nada do que se faz nela é salvo. */
  const [preview, setPreview] = useState<PlanState | null>(null);
  const [toast, setToast] = useState("");

  // Quem já tem conta não precisa da página de apresentação.
  const screen = chosen === "rua" && account ? "hoje" : chosen;
  const plan = preview ?? saved;

  const setRole = (next: "guest" | "couple" | "assessor") => {
    setDoor(next);
    sessionStorage.setItem("nossocasamento.door", next);
  };

  useEffect(() => {
    // sessionStorage só existe no navegador.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (sessionStorage.getItem("nossocasamento.door") === "assessor") setDoor("assessor");
  }, []);

  const persist = (next: PlanState) => {
    if (preview) setPreview(next);
    else savePlanState(next);
  };

  const go = (id: PlanScreen) => setScreen(id);

  const flash = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(""), 2400);
  };

  const open = preview != null || account || mode === "local";
  const couple = open && door === "couple" && COUPLE_SCREENS.includes(screen);
  const assessor = open && door === "assessor" && COUPLE_SCREENS.includes(screen);
  const showChrome = couple || assessor;
  const confirmed = heads(plan.guests);
  const confirmedPeople = plan.guests.filter((g) => g.status === "confirmed").length;
  const waiting = plan.guests.filter((g) => g.status === "pending").length;
  const buffet = buffetOf(plan);
  const months = monthsUntil(plan.date);
  const action = nextAction(plan);
  const usedPct = plan.budget ? Math.min(100, Math.round((buffet / plan.budget) * 100)) : 0;

  const confirmGuest = (id: string, extra?: Partial<PlanGuest>) => {
    const next = {
      ...plan,
      guests: plan.guests.map((g) =>
        g.id === id
          ? {
              ...g,
              status: "confirmed" as const,
              meal: extra?.meal || g.meal || "carne",
              events: extra?.events?.length ? extra.events : g.events.length ? g.events : ["igreja", "festa"],
              partySize: extra?.partySize || g.partySize,
              plusOne: extra?.plusOne ?? g.plusOne,
            }
          : g,
      ),
    };
    persist(next);
    flash(`Presença confirmada. Buffet estimado: ${money(buffetOf(next))}.`);
  };

  /** Prévia do convidado com os nomes do casal, sem mexer na lista de verdade. */
  const asGuest = () => {
    setPreview({ ...saved, guests: demoPlan().guests });
    setRole("guest");
    go("convidado");
  };

  const joao = plan.guests.find((g) => g.id === "joao");

  return (
    <div
      data-screen={screen}
      data-door={door}
      className={screen === "rua" ? "" : "min-h-screen bg-cream"}
    >
      {toast ? (
        <div className="nc-toast fixed left-1/2 top-4 z-50 max-w-md -translate-x-1/2 rounded-xl bg-wine px-4 py-3 text-sm text-white shadow-lg">
          {toast}
        </div>
      ) : null}

      {screen === "rua" || preview ? null : (
        <div className="mx-auto max-w-6xl px-6">
          <PlanNotice />
        </div>
      )}

      <div key={screen} className="nc-in">
      {screen === "rua" && (
        <Rua
          startCouple={() => {
            setRole("couple");
            setPreview(null);
            go("criar");
          }}
          startGuest={() => {
            setRole("guest");
            setPreview(demoPlan());
            go("convidado");
          }}
        />
      )}

      {screen !== "rua" && !open ? (
        <p className="p-10 text-center text-wine/60">{mode === "error" ? "" : "Carregando…"}</p>
      ) : null}

      {screen === "criar" && open && <Criar plan={plan} persist={persist} go={go} account={account} />}

      {screen !== "rua" && screen !== "criar" && open && (
        <div className="mx-auto flex min-h-screen max-w-6xl">
          {showChrome ? (
            <aside className="hidden w-52 shrink-0 border-r border-wine/10 bg-white md:block">
              <p className="border-b border-wine/10 p-5 font-display text-lg text-wine">
                {namesOf(plan)}
                {assessor ? <span className="mt-1 block font-sans text-xs text-wine/60">Visão da assessoria</span> : null}
              </p>
              <nav className="p-3">
                {(assessor ? ASSESSOR_RAIL : RAIL).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => go(item.id)}
                    className={`mb-1 block w-full rounded-lg px-3 py-2.5 text-left text-sm ${
                      railOn(item.id, screen)
                        ? "bg-cream font-semibold text-wine"
                        : "text-wine/70 hover:bg-cream"
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </nav>
            </aside>
          ) : null}

          <div className="min-w-0 flex-1 pb-24 md:pb-8">
            {screen === "hoje" && (
              <Hoje plan={plan} persist={persist} go={go} months={months} confirmed={confirmed} buffet={buffet} action={action} />
            )}
            {screen === "site" && (
              <Site
                plan={plan}
                go={go}
                account={account}
                asGuest={asGuest}
              />
            )}
            {screen === "gente" && (
              <Gente plan={plan} persist={persist} go={go} flash={flash} confirmed={confirmed} confirmedPeople={confirmedPeople} waiting={waiting} />
            )}
            {screen === "grana" && <Grana plan={plan} persist={persist} go={go} buffet={buffet} confirmed={confirmed} usedPct={usedPct} account={account} />}
            {screen === "tarefas" && <Tarefas plan={plan} persist={persist} go={go} months={months} />}
            {screen === "mesas" && <Mesas plan={plan} persist={persist} flash={flash} />}
            {screen === "hotel" && (
              <Hotel
                plan={plan}
                go={go}
                door={door}
                account={account}
                previewGuest={asGuest}
              />
            )}
            {screen === "papel" && <Papel plan={plan} persist={persist} />}
            {screen === "mais" && (
              <Mais
                go={go}
                account={account}
                sitAssessor={() => {
                  setRole("assessor");
                  flash("Assim fica a visão da assessoria: convidados, tarefas e roteiro, sem valores nem PIX.");
                  go("assessora");
                }}
              />
            )}
            {screen === "assessora" && <Assessora plan={plan} go={go} confirmed={confirmed} />}
            {screen === "roteiro" && <Roteiro dayPlan={extra.dayPlan} />}
            {screen === "caderno" && <Caderno plan={plan} persist={persist} />}
            {screen === "zap" && <Zap plan={plan} go={go} months={months} />}
            {screen === "convidado" && (
              <Convidado
                plan={plan}
                go={go}
                backToCouple={() => {
                  setRole("couple");
                  setPreview(null);
                  go("hoje");
                }}
              />
            )}
            {screen === "rsvp" && (
              <Rsvp plan={plan} go={go} confirmGuest={confirmGuest} joao={joao} flash={flash} />
            )}
            {screen === "endereco" && <Endereco plan={plan} persist={persist} flash={flash} go={go} />}
          </div>
        </div>
      )}
      </div>

      {showChrome ? (
        <nav className="fixed inset-x-0 bottom-0 z-40 flex border-t border-wine/10 bg-white md:hidden">
          {(assessor ? ASSESSOR_TABS : TABS).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => go(t.id)}
              className={`flex-1 py-3 text-[11px] ${
                screen === t.id || (t.id === "mais" && MAIS.has(screen)) ? "font-semibold text-wine" : "text-wine/45"
              }`}
            >
              {t.label}
            </button>
          ))}
        </nav>
      ) : null}
    </div>
  );
}

function Rua({
  startCouple,
  startGuest,
}: {
  startCouple: () => void;
  startGuest: () => void;
}) {
  return (
    <>
      <section className="relative min-h-[88svh] overflow-hidden text-white">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={asset("/photos/ensaio.jpg")} alt="" className="absolute inset-0 h-full w-full object-cover" />
        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-black/20" />
        <div className="relative z-10 mx-auto flex min-h-[88svh] max-w-3xl flex-col justify-end px-4 pb-16">
          <h1 className="font-display text-5xl leading-tight md:text-7xl">O plano do casamento de vocês.</h1>
          <p className="mt-5 max-w-xl text-lg font-light text-white/90">
            Comece pelo site dos convidados. Depois o plano mostra o próximo passo a cada semana, e a assessoria pode acompanhar junto.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <button type="button" onClick={startCouple} className="rounded-lg bg-wine px-8 py-4 font-semibold text-white">
              Começar o plano
            </button>
            <button type="button" onClick={startGuest} className="rounded-lg border border-white/70 px-8 py-4 font-semibold text-white">
              Ver como o convidado vê
            </button>
            <Link href="/" className="rounded-lg border border-white/40 px-8 py-4 font-semibold text-white/80">
              Voltar
            </Link>
          </div>
        </div>
      </section>
      <section className="grid md:grid-cols-3">
        {[
          ["O site", "Data, local, confirmação de presença e PIX num link só."],
          ["O plano", "Toda semana, as tarefas da vez prontas para mandar no WhatsApp."],
          ["A assessoria", "Acompanha convidados e roteiro, sem acesso aos valores."],
        ].map(([k, t]) => (
          <div key={k} className="border-t border-wine/10 bg-cream px-8 py-12">
            <p className="font-display text-2xl text-wine">{k}</p>
            <p className="mt-2 text-wine/75">{t}</p>
          </div>
        ))}
      </section>
    </>
  );
}

function Criar({
  plan: saved,
  persist,
  go,
  account,
}: {
  plan: PlanState;
  persist: (p: PlanState) => void;
  go: (s: PlanScreen) => void;
  account: boolean;
}) {
  const [step, setStep] = useState(0);
  // Só vai para o plano ao tocar em Continuar: meio nome digitado não aparece no site do casal.
  const [draft, setDraft] = useState<Partial<PlanState>>({});
  const plan = { ...saved, ...draft };
  const [err, setErr] = useState("");
  const [bad, setBad] = useState<string[]>([]);
  const [shake, setShake] = useState(0);
  const fail = (fields: string[], message: string) => {
    setBad(fields);
    setErr(message);
    setShake((n) => n + 1);
  };
  const next = () => {
    if (step === 0) {
      const miss = [!plan.p1.trim() && "p1", !plan.p2.trim() && "p2"].filter(Boolean) as string[];
      if (miss.length) {
        fail(miss, "Escrevam os dois nomes para continuar.");
        return;
      }
    }
    if (step === 1) {
      const miss = [!plan.date && "date", !plan.city.trim() && "city"].filter(Boolean) as string[];
      if (miss.length) {
        fail(miss, "Preencham a data e a cidade para continuar.");
        return;
      }
    }
    if (step === 2) {
      const miss = [
        (!plan.guestsTarget || plan.guestsTarget < 1) && "guests",
        (!plan.budget || plan.budget < 1) && "budget",
      ].filter(Boolean) as string[];
      if (miss.length) {
        fail(miss, "Preencham o número de convidados e o orçamento para continuar.");
        return;
      }
    }
    setBad([]);
    setErr("");
    persist(plan);
    setDraft({});
    if (step < 3) setStep(step + 1);
    else go("hoje");
  };
  const back = () => {
    setBad([]);
    setErr("");
    if (step > 0) setStep(step - 1);
    else go(account ? "hoje" : "rua");
  };
  const patch = (partial: Partial<PlanState>, field: string) => {
    setBad((prev) => prev.filter((x) => x !== field));
    if (err) setErr("");
    setDraft((d) => ({ ...d, ...partial }));
  };
  return (
    <div className="mx-auto max-w-md px-4 py-12">
      <p className="text-xs text-wine/50">Passo {step + 1} de 4</p>
      <div className="mt-3 flex gap-2">
        {[0, 1, 2, 3].map((i) => (
          <i key={i} className={`h-1 flex-1 rounded-full ${i <= step ? "bg-wine" : "bg-wine/15"}`} />
        ))}
      </div>
      <div key={`${step}-${shake}`} className={err ? "nc-shake" : "nc-in"}>
      {step === 0 && (
        <>
          <h1 className="mt-8 font-display text-4xl text-wine">Como vocês se chamam?</h1>
          <label className="mt-6 block text-sm text-wine/70">Primeiro nome</label>
          <input
            className={fieldCls(bad.includes("p1"))}
            placeholder="Marina"
            maxLength={80}
            value={plan.p1}
            aria-invalid={bad.includes("p1")}
            onChange={(e) => patch({ p1: e.target.value }, "p1")}
          />
          <label className="mt-4 block text-sm text-wine/70">Segundo nome</label>
          <input
            className={fieldCls(bad.includes("p2"))}
            placeholder="Thiago"
            maxLength={80}
            value={plan.p2}
            aria-invalid={bad.includes("p2")}
            onChange={(e) => patch({ p2: e.target.value }, "p2")}
          />
          <p className="mt-3 text-sm text-wine/60">Os nomes aparecem no site e no plano. Dá para mudar depois.</p>
        </>
      )}
      {step === 1 && (
        <>
          <h1 className="mt-8 font-display text-4xl text-wine">Quando e onde vai ser?</h1>
          <label className="mt-6 block text-sm text-wine/70">Data</label>
          <input
            type="date"
            className={fieldCls(bad.includes("date"))}
            value={plan.date}
            aria-invalid={bad.includes("date")}
            onChange={(e) => patch({ date: e.target.value }, "date")}
          />
          <label className="mt-4 block text-sm text-wine/70">Cidade</label>
          <input
            className={fieldCls(bad.includes("city"))}
            value={plan.city}
            aria-invalid={bad.includes("city")}
            onChange={(e) => patch({ city: e.target.value, perHead: estimatePerHead(e.target.value) }, "city")}
          />
          <label className="mt-4 block text-sm text-wine/70">Cerimônia</label>
          <select
            className="mt-1 w-full rounded-lg border border-wine/20 px-4 py-3"
            value={plan.rite}
            onChange={(e) => {
              const rite = e.target.value as Rite;
              patch({ rite, tasks: plan.tasks.map((t) => (t.id === "docs" ? { ...t, title: docsTaskTitle(rite) } : t)) }, "rite");
            }}
          >
            <option value="civil">Só no civil</option>
            <option value="igreja">Na igreja</option>
            <option value="os dois">Civil e igreja</option>
          </select>
        </>
      )}
      {step === 2 && (
        <>
          <h1 className="mt-8 font-display text-4xl text-wine">Quantos convidados e quanto querem gastar?</h1>
          <label className="mt-6 block text-sm text-wine/70">Convidados</label>
          <input
            type="number"
            min={1}
            className={fieldCls(bad.includes("guests"))}
            value={plan.guestsTarget || ""}
            aria-invalid={bad.includes("guests")}
            onChange={(e) => patch({ guestsTarget: Number(e.target.value) }, "guests")}
          />
          <label className="mt-4 block text-sm text-wine/70">Orçamento total (R$)</label>
          <input
            type="number"
            min={1}
            className={fieldCls(bad.includes("budget"))}
            value={plan.budget || ""}
            aria-invalid={bad.includes("budget")}
            onChange={(e) => patch({ budget: Number(e.target.value) }, "budget")}
          />
          <p className="mt-3 text-sm text-wine/60">
            Com {plan.guestsTarget} convidados a {money(plan.perHead)} por pessoa, o buffet fica em {money(plan.guestsTarget * plan.perHead)}. O valor por pessoa é uma estimativa nossa; troquem pelo orçamento real quando tiverem.
          </p>
        </>
      )}
      {step === 3 && (
        <>
          <h1 className="mt-8 font-display text-4xl text-wine">Qual destas fotos tem mais a cara do casamento?</h1>
          <div className="mt-6 grid grid-cols-2 gap-3">
            {(["jardim", "noite", "papel", "costa"] as Face[]).map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => patch({ face: f }, "face")}
                className={`relative overflow-hidden rounded-xl ${plan.face === f ? "ring-2 ring-wine-light" : ""}`}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={asset(faceFile(f))} alt={f} className="h-24 w-full object-cover" />
                <span className="absolute bottom-2 left-2 text-sm capitalize text-white">{f}</span>
              </button>
            ))}
          </div>
        </>
      )}
      {err ? (
        <p className="mt-4 text-sm font-semibold text-wine" role="alert" aria-live="polite">
          {err}
        </p>
      ) : null}
      </div>
      <button type="button" onClick={next} className="mt-8 w-full rounded-lg bg-wine py-4 font-semibold text-white">
        {step === 3 ? "Ver o plano" : "Continuar"}
      </button>
      <button type="button" onClick={back} className="mt-3 w-full py-2 text-sm font-semibold text-wine/60">
        Voltar
      </button>
    </div>
  );
}

function Hoje({
  plan,
  persist,
  go,
  months,
  confirmed,
  buffet,
  action,
}: {
  plan: PlanState;
  persist: (p: PlanState) => void;
  go: (s: PlanScreen) => void;
  months: number;
  confirmed: number;
  buffet: number;
  action: PlanTask | null;
}) {
  return (
    <div className="grid gap-8 p-6 lg:grid-cols-[1.1fr_.9fr]">
      <div>
        <p className="text-sm text-wine/70">
          {plan.p1 || plan.p2 ? `${namesOf(plan)}, faltam` : "Faltam"} {months} meses para o casamento{plan.city ? ` em ${plan.city}` : ""}.
        </p>
        <h1 className="mt-4 font-display text-4xl text-wine">{action ? action.title : "Todas as tarefas feitas"}</h1>
        {action ? (
          <>
            <p className="mt-3 max-w-md text-wine/70">{action.hint}</p>
            <button
              type="button"
              onClick={() => {
                persist({ ...plan, tasks: plan.tasks.map((t) => (t.id === action.id ? { ...t, done: true } : t)) });
                go("tarefas");
              }}
              className="mt-6 rounded-lg bg-wine px-8 py-3 font-semibold text-white"
            >
              Marcar como feito
            </button>
          </>
        ) : null}
        <div className="mt-6 grid grid-cols-2 gap-3">
          <div className="rounded-xl border border-wine/12 bg-white p-4">
            <p className="text-sm text-wine/60">Convidados confirmados</p>
            <p className="font-display text-3xl text-wine">{confirmed}</p>
          </div>
          <div className="rounded-xl border border-wine/12 bg-white p-4">
            <p className="text-sm text-wine/60">Orçamento</p>
            {plan.budget ? (
              <p className="font-display text-xl text-wine sm:text-3xl">{money(plan.budget)}</p>
            ) : (
              <button type="button" onClick={() => go("criar")} className="mt-1 text-left font-semibold text-wine underline">
                Definir orçamento
              </button>
            )}
          </div>
        </div>
        <p className="mt-4 rounded-xl bg-cream p-3 text-sm text-wine/80">
          Buffet estimado para os confirmados: {money(buffet)} ({confirmed} × {money(plan.perHead)}).
        </p>
        <div className="mt-4 flex flex-wrap gap-3 text-sm font-semibold text-wine">
          <Link href="/casal" className="underline">O que falta</Link>
          <Link href="/fornecedores" className="underline">Fornecedores com preço</Link>
          <Link href="/contratos" className="underline">Contratos</Link>
          <button type="button" onClick={() => go("criar")} className="underline">
            Data, cidade e orçamento
          </button>
        </div>
      </div>
      <div className="hidden md:block">
        <p className="text-sm font-semibold text-wine">Próximas tarefas</p>
        {[
          ...plan.tasks.filter((t) => !t.done).slice(0, 4).map((t) => [t.title, t.hint]),
        ].map(([title, hint]) => (
          <div key={title} className="mt-3 border-b border-wine/10 pb-3">
            <strong className="text-wine">{title}</strong>
            <p className="text-sm text-wine/60">{hint}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

function Site({ plan, go, account, asGuest }: { plan: PlanState; go: (s: PlanScreen) => void; account: boolean; asGuest: () => void }) {
  return (
    <div>
      <div className="relative h-56 overflow-hidden text-white">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={asset(faceFile(plan.face))} alt="" className="absolute inset-0 h-full w-full object-cover" />
        <div className="absolute inset-0 bg-gradient-to-t from-black/70" />
        <div className="relative px-6 pt-28">
          <p className="text-sm capitalize text-white/85">Modelo {plan.face}</p>
          <h1 className="font-display text-4xl">
            {namesOf(plan)}
          </h1>
        </div>
      </div>
      <div className="space-y-3 p-6">
        <p className="text-wine/70">No editor vocês trocam fotos, textos, local e lista de presentes.</p>
        <Link href={account ? "/app/editor" : "/criar"} className="inline-block rounded-lg bg-wine px-5 py-2 text-sm font-semibold text-white">
          Editar o site
        </Link>
        <div className="flex flex-wrap gap-2">
          {account ? (
            <Link href="/app/preview" className="rounded-lg border border-wine/20 px-5 py-2 text-sm font-semibold text-wine">
              Ver como o convidado vê
            </Link>
          ) : (
            <button type="button" onClick={asGuest} className="rounded-lg border border-wine/20 px-5 py-2 text-sm font-semibold text-wine">
              Ver como o convidado vê
            </button>
          )}
          <button type="button" onClick={() => go("papel")} className="rounded-lg border border-wine/20 px-5 py-2 text-sm font-semibold text-wine">
            Convite impresso
          </button>
        </div>
      </div>
    </div>
  );
}

function Gente({
  plan,
  persist,
  go,
  flash,
  confirmed,
  confirmedPeople,
  waiting,
}: {
  plan: PlanState;
  persist: (p: PlanState) => void;
  go: (s: PlanScreen) => void;
  flash: (m: string) => void;
  confirmed: number;
  confirmedPeople: number;
  waiting: number;
}) {
  const exportCsv = () => {
    const blob = new Blob([guestsToCsv(plan.guests)], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "convidados.csv";
    a.click();
    URL.revokeObjectURL(url);
  };
  const pendingNames = plan.guests.filter((g) => g.status === "pending").map((g) => g.name.split(" ")[0]).join(", ");
  return (
    <div className="p-6">
      <div className="max-w-2xl">
        <h1 className="font-display text-4xl text-wine">Convidados</h1>
        <p className="mt-2 text-wine/70">
          {confirmedPeople} {confirmedPeople === 1 ? "confirmou" : "confirmaram"} e {waiting} ainda não {waiting === 1 ? "respondeu" : "responderam"}. Contando acompanhantes, buffet para {confirmed}.
        </p>
        <GuestList guests={plan.guests} onChange={(guests) => persist({ ...plan, guests })} flash={flash} />
        <div className="mt-4 flex flex-wrap gap-2">
          <button type="button" onClick={() => go("mesas")} className="rounded-lg border border-wine/20 px-5 py-2 text-sm font-semibold text-wine">
            Montar as mesas
          </button>
          <a
            href={whatsappShareUrl(
              `Oi! Ainda falta confirmar presença no casamento de ${namesOf(plan)}. Quem não respondeu: ${pendingNames || "ninguém"}.`,
            )}
            target="_blank"
            rel="noreferrer"
            className="rounded-lg border border-wine/20 px-5 py-2 text-sm font-semibold text-wine"
          >
            Cobrar quem não respondeu
          </a>
          <button type="button" onClick={exportCsv} className="rounded-lg border border-wine/20 px-5 py-2 text-sm font-semibold text-wine">
            Baixar a lista (CSV)
          </button>
          <label className="cursor-pointer rounded-lg border border-wine/20 px-5 py-2 text-sm font-semibold text-wine">
            Importar planilha (CSV)
            <input
              type="file"
              accept=".csv,text/csv"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                void file.text().then((text) => {
                  const known = new Set(plan.guests.map((g) => g.name.toLowerCase()));
                  const extra = parseGuestCsv(text).filter((g) => !known.has(g.name.toLowerCase()));
                  if (!extra.length) return flash("Nenhum convidado novo na planilha.");
                  persist({ ...plan, guests: [...extra.map(cleanGuest), ...plan.guests] });
                  flash(extra.length === 1 ? "1 convidado adicionado." : `${extra.length} convidados adicionados.`);
                });
                e.target.value = "";
              }}
            />
          </label>
        </div>
      </div>
    </div>
  );
}

function Grana({
  plan,
  persist,
  go,
  buffet,
  confirmed,
  usedPct,
  account,
}: {
  plan: PlanState;
  persist: (p: PlanState) => void;
  go: (s: PlanScreen) => void;
  buffet: number;
  confirmed: number;
  usedPct: number;
  account?: boolean;
}) {
  return (
    <div className="grid gap-8 p-6 lg:grid-cols-2">
      <div>
        <h1 className="font-display text-4xl text-wine">{plan.budget ? `Orçamento de ${money(plan.budget)}` : "Orçamento"}</h1>
        {plan.budget ? (
          <p className="mt-2 text-wine/70">O buffet estimado para os confirmados já usa {usedPct}% desse valor.</p>
        ) : (
          <button type="button" onClick={() => go("criar")} className="mt-2 font-semibold text-wine underline">
            Definir quanto querem gastar
          </button>
        )}
        <div className="mt-4 rounded-xl border border-wine/12 bg-white p-5">
          <p className="text-sm text-wine/60">Buffet: {confirmed} lugares a {money(plan.perHead)}</p>
          <p className="font-display text-3xl text-wine">{money(buffet)}</p>
        </div>
        <div className="mt-3 rounded-xl border border-wine/12 bg-white p-5">
          <p className="text-sm text-wine/60">Presentes recebidos pelo PIX</p>
          <p className="font-display text-2xl text-wine">{money(plan.pixReceived)}</p>
          <p className="mt-1 text-xs text-wine/60">A assessoria não vê este valor.</p>
        </div>
        <button type="button" onClick={() => go("gente")} className="mt-5 rounded-lg bg-wine px-6 py-3 font-semibold text-white">
          Ver quem não respondeu
        </button>
        <Link href="/casal" className="ml-3 inline-block text-sm font-semibold text-wine underline">
          Orçamento por categoria
        </Link>
      </div>
      <div>
        <p className="text-sm font-semibold text-wine">Orçamentos de buffet que vocês receberam</p>
        <div className="mt-3 rounded-xl border border-wine/12 bg-white p-5">
          {plan.quotes.map((q, i) => (
            <label key={i} className="flex items-center justify-between gap-3 border-b border-wine/10 py-3 last:border-0">
              <input
                className="w-1/2 bg-transparent"
                placeholder="Nome do buffet"
                maxLength={200}
                value={q.name}
                onChange={(e) => {
                  const quotes = plan.quotes.map((x, j) => (j === i ? { ...x, name: e.target.value } : x));
                  persist({ ...plan, quotes });
                }}
              />
              <input
                type="number"
                className="w-24 bg-transparent text-right"
                placeholder="R$ por pessoa"
                value={q.perHead || ""}
                onChange={(e) => {
                  const quotes = plan.quotes.map((x, j) => (j === i ? { ...x, perHead: Number(e.target.value) } : x));
                  persist({ ...plan, quotes });
                }}
              />
            </label>
          ))}
          <p className="mt-3 text-xs text-wine/60">Anotem o nome e o preço por pessoa de cada proposta para comparar.</p>
        </div>
        <Link href={account ? "/app/presentes" : "/demo/presentes"} className="mt-4 inline-block text-sm font-semibold text-wine underline">
          Ver a lista de presentes
        </Link>
      </div>
    </div>
  );
}

function Tarefas({
  plan,
  persist,
  go,
  months,
}: {
  plan: PlanState;
  persist: (p: PlanState) => void;
  go: (s: PlanScreen) => void;
  months: number;
}) {
  return (
    <div className="p-6">
      <h1 className="font-display text-4xl text-wine">Tarefas</h1>
      <p className="mt-2 text-wine/70">Faltam {months} meses. Marquem o que já foi feito.</p>
      <ul className="mt-6 max-w-xl">
        {plan.tasks.map((t) => (
          <li key={t.id} className="flex gap-3 border-b border-dashed border-wine/15 py-4">
            <button
              type="button"
              aria-label={t.done ? `Desmarcar: ${t.title}` : `Marcar como feito: ${t.title}`}
              onClick={() => persist({ ...plan, tasks: plan.tasks.map((x) => (x.id === t.id ? { ...x, done: !x.done } : x)) })}
              className={`mt-0.5 h-5 w-5 shrink-0 rounded-full border border-wine ${t.done ? "bg-wine" : ""}`}
            />
            <div className={t.done ? "text-wine/40 line-through" : ""}>
              <p className="font-semibold text-wine">{t.title}</p>
              <p className="text-sm text-wine/60">{t.hint}</p>
            </div>
          </li>
        ))}
      </ul>
      <a
        href={whatsappShareUrl(`${namesOf(plan)}, faltam ${months} meses para o casamento. Tarefa da semana: ${plan.tasks.find((t) => !t.done)?.title ?? "nenhuma pendente"}.`)}
        target="_blank"
        rel="noreferrer"
        className="mt-6 inline-block rounded-lg bg-wine px-6 py-3 font-semibold text-white"
      >
        Mandar no WhatsApp
      </a>
      <button type="button" onClick={() => go("zap")} className="ml-2 mt-6 rounded-lg border border-wine/20 px-6 py-3 font-semibold text-wine">
        Ver a mensagem
      </button>
    </div>
  );
}

function Mesas({
  plan,
  persist,
  flash,
}: {
  plan: PlanState;
  persist: (p: PlanState) => void;
  flash: (m: string) => void;
}) {
  const standing = plan.guests.filter((g) => g.status === "confirmed" && g.table == null);
  // Sempre sobra uma mesa vazia: oito lugares por mesa, ou o que o casal já usou.
  const last = Math.max(4, Math.ceil(heads(plan.guests) / 8), ...plan.guests.map((g) => (g.table ?? 0) + 1));
  const tables = Array.from({ length: last }, (_, i) => i + 1);
  const seat = (g: PlanGuest, table: number | null) => {
    persist({ ...plan, guests: plan.guests.map((x) => (x.id === g.id ? { ...x, table } : x)) });
    flash(table ? `${g.name.split(" ")[0]} na mesa ${table}.` : `${g.name.split(" ")[0]} sem mesa.`);
  };
  return (
    <div className="p-6">
      <h1 className="font-display text-4xl text-wine">Mesas</h1>
      <p className="mt-2 text-wine/70">
        {standing.length ? `${standing.length} ${standing.length === 1 ? "confirmado" : "confirmados"} ainda sem mesa.` : "Todos os confirmados já têm mesa."}
      </p>
      <ul className="mt-4 max-w-xl">
        {plan.guests.map((g) => (
          <li key={g.id} className="flex items-center justify-between border-b border-wine/10 py-3">
            <span>{g.name}</span>
            {g.status === "confirmed" ? (
              <select
                aria-label={`Mesa de ${g.name}`}
                value={g.table ?? ""}
                onChange={(e) => seat(g, Number(e.target.value) || null)}
                className="rounded-lg border border-wine/20 bg-white px-3 py-1.5 text-sm text-wine"
              >
                <option value="">Sem mesa</option>
                {tables.map((n) => (
                  <option key={n} value={n}>
                    Mesa {n}
                  </option>
                ))}
              </select>
            ) : (
              <span className="shrink-0 text-xs text-wine/60">{g.status === "declined" ? "não vem" : "não confirmou"}</span>
            )}
          </li>
        ))}
      </ul>
      <div className="mt-8 hidden grid-cols-4 gap-4 md:grid">
        {tables.map((n) => (
          <button
            key={n}
            type="button"
            onClick={() => {
              const first = standing[0];
              if (!first) {
                flash("Todos os confirmados já têm mesa.");
                return;
              }
              seat(first, n);
            }}
            className={`grid aspect-square place-items-center rounded-full border-2 border-dashed border-accent-ink p-4 text-center text-sm ${plan.guests.some((g) => g.table === n) ? "bg-[#f4ece4]" : ""}`}
          >
            Mesa {n}
            <br />
            {plan.guests
              .filter((g) => g.table === n)
              .map((g) => g.name.split(" ")[0])
              .join(", ") || "vazia"}
          </button>
        ))}
      </div>
    </div>
  );
}

function Hotel({
  plan,
  go,
  door,
  account,
  previewGuest,
}: {
  plan: PlanState;
  go: (s: PlanScreen) => void;
  door: "guest" | "couple" | "assessor";
  account: boolean;
  previewGuest: () => void;
}) {
  return (
    <div className="p-6">
      <h1 className="font-display text-4xl text-wine">Hospedagem</h1>
      <p className="mt-2 max-w-lg text-wine/70">Os hotéis que vocês indicarem aparecem no site. Cada convidado reserva e paga o próprio quarto.</p>
      {plan.hotels.length ? null : <p className="mt-4 text-sm text-wine/60">Nenhum hotel indicado ainda.</p>}
      {plan.hotels.map((h) => (
        <div key={h.name} className="mt-4 max-w-lg rounded-xl border border-wine/12 bg-white p-5">
          <strong className="text-wine">{h.name}</strong>
          <p className="text-sm text-wine/60">
            {h.price ? `Diária de ${money(h.price)}, ` : ""}
            {h.rooms} quartos
          </p>
          <a
            href={`https://www.booking.com/searchresults.pt-br.html?ss=${encodeURIComponent(`${h.name} ${plan.city}`)}`}
            target="_blank"
            rel="noreferrer"
            className="mt-2 inline-block text-sm font-semibold text-wine underline"
          >
            Ver no Booking
          </a>
        </div>
      ))}
      {account ? null : (
        <button
          type="button"
          onClick={() => (door === "guest" ? go("convidado") : door === "couple" ? previewGuest() : go("mais"))}
          className="mt-6 rounded-lg bg-wine px-6 py-3 font-semibold text-white"
        >
          {door === "guest" ? "Voltar ao site" : "Ver como aparece no site"}
        </button>
      )}
    </div>
  );
}

function Papel({ plan, persist }: { plan: PlanState; persist: (p: PlanState) => void }) {
  return (
    <div className="p-6">
      <h1 className="font-display text-4xl text-wine">Convite impresso</h1>
      <p className="mt-2 max-w-lg text-wine/70">O convite de papel usa a mesma foto e as mesmas cores do site. Modelo escolhido: <span className="capitalize">{plan.face}</span>.</p>
      <div className="mt-6 grid max-w-md grid-cols-2 gap-3">
        {(["jardim", "noite", "papel", "costa"] as Face[]).map((f) => (
          <button key={f} type="button" onClick={() => persist({ ...plan, face: f })} className={`overflow-hidden rounded-xl ${plan.face === f ? "ring-2 ring-wine-light" : ""}`}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={asset(faceFile(f))} alt={f} className="h-28 w-full object-cover" />
          </button>
        ))}
      </div>
    </div>
  );
}

function Mais({
  go,
  account,
  sitAssessor,
}: {
  go: (s: PlanScreen) => void;
  account?: boolean;
  sitAssessor: () => void;
}) {
  return (
    <div className="space-y-4 p-6">
      <h1 className="font-display text-4xl text-wine">Mais opções</h1>
      <div className="max-w-lg rounded-xl border border-wine/12 bg-white p-5">
        <strong className="text-wine">Assessoria</strong>
        <p className="mt-1 text-sm text-wine/60">O convite por link ainda não existe. Aqui dá para ver como será a visão dela: convidados, tarefas e roteiro, sem valores nem a chave PIX.</p>
        <button type="button" onClick={sitAssessor} className="mt-3 rounded-lg bg-wine px-4 py-2 text-sm font-semibold text-white">
          Ver como a assessoria
        </button>
      </div>
      {[
        ["tarefas", "Tarefas", "O que falta fazer, com a mensagem da semana pronta para o WhatsApp."],
        ["mesas", "Mesas", "Escolham a mesa de cada convidado confirmado."],
        ["roteiro", "Roteiro do dia", "Os horários do casamento, que vocês e a assessoria veem igual."],
        ["caderno", "Anotações", "Recados que só vocês dois leem."],
        ["hotel", "Hospedagem", "Hotéis indicados para os convidados de fora."],
        ["papel", "Convite impresso", "Mesma foto e mesmas cores do site."],
        ["zap", "Mensagem da semana", "Abre o WhatsApp com o texto pronto. Vocês escolhem para quem mandar."],
      ].map(([id, t, d]) => (
        <button key={id} type="button" onClick={() => go(id as PlanScreen)} className="block w-full max-w-lg rounded-2xl bg-white p-5 text-left shadow-sm">
          <strong className="text-wine">{t}</strong>
          <p className="text-sm text-wine/60">{d}</p>
        </button>
      ))}
      {[
        ["/casal", "O que falta", "O que ainda precisa ser contratado, pago e respondido."],
        ["/fornecedores", "Fornecedores com preço", "Espaço, buffet, foto e decoração com o valor calculado para os seus convidados."],
        ["/contratos", "Contratos e parcelas", "Propostas, assinatura e pagamento de cada fornecedor."],
        ["/dia-d", "Dia do casamento", "Horários da equipe e lista de chegada dos convidados."],
      ].map(([href, t, d]) => (
        <Link key={href} href={href} className="block w-full max-w-lg rounded-2xl bg-white p-5 text-left shadow-sm">
          <strong className="text-wine">{t}</strong>
          <p className="text-sm text-wine/60">{d}</p>
        </Link>
      ))}
      <Link href={account ? "/app/editor" : "/criar"} className="block max-w-lg text-sm font-semibold text-wine underline">
        Editar o site
      </Link>
      {account ? (
        <div className="flex max-w-lg flex-wrap gap-3 text-sm font-semibold text-wine">
          <Link href="/app/preview" className="underline">Prévia</Link>
          <Link href="/app/presentes" className="underline">Presentes</Link>
          <Link href="/app/arquivo" className="underline">Arquivo</Link>
          <Link href="/app/planos" className="underline">Planos</Link>
          <Link href="/app/dominio" className="underline">Domínio</Link>
        </div>
      ) : (
        <Link href="/demo/presentes" className="block max-w-lg text-sm font-semibold text-wine underline">
          Ver a lista de presentes de exemplo
        </Link>
      )}
    </div>
  );
}

function Assessora({ plan, go, confirmed }: { plan: PlanState; go: (s: PlanScreen) => void; confirmed: number }) {
  return (
    <div className="p-6">
      <p className="text-sm text-wine/70">Visão da assessoria</p>
      <h1 className="mt-1 font-display text-4xl text-wine">
        {namesOf(plan)}
      </h1>
      <p className="mt-2 text-wine/70">
        Casamento{plan.city ? ` em ${plan.city}` : ""}
        {plan.date ? `, no dia ${plan.date.split("-").reverse().join("/")}` : ""}.
      </p>
      <div className="mt-4 max-w-lg rounded-xl border border-wine/12 bg-white p-5">
        <strong>Confirmações de presença</strong>
        <p className="text-sm text-wine/60">{confirmed} lugares confirmados até agora. A lista atualiza quando um convidado responde.</p>
      </div>
      <p className="mt-4 text-sm text-wine/60">A assessoria não vê a chave PIX, os presentes recebidos nem o orçamento.</p>
      <button type="button" onClick={() => go("roteiro")} className="mt-6 rounded-lg bg-wine px-6 py-3 font-semibold text-white">
        Ver o roteiro do dia
      </button>
    </div>
  );
}

function Roteiro({ dayPlan }: { dayPlan: PlanExtra["dayPlan"] }) {
  const items = [...dayPlan].sort((a, b) => a.time.localeCompare(b.time));
  return (
    <div className="grid gap-8 p-6 lg:grid-cols-2">
      <div>
        <h1 className="font-display text-4xl text-wine">Roteiro do dia</h1>
        <p className="mt-2 text-wine/70">Vocês e a assessoria veem os mesmos horários.</p>
        {items.length ? null : <p className="mt-4 text-sm text-wine/60">Nenhum horário ainda.</p>}
        {items.map((i, n) => (
          <div key={n} className="mt-4 border-b border-wine/10 pb-3">
            <strong className="text-wine">{i.time}</strong>
            <p className="text-sm text-wine/60">
              {i.what}
              {i.who ? ` (${i.who})` : ""}
            </p>
          </div>
        ))}
        <Link href="/dia-d" className="mt-5 inline-block rounded-lg bg-wine px-6 py-3 font-semibold text-white">
          Editar horários
        </Link>
      </div>
      <div className="hidden md:block">
        <div className="rounded-xl border border-wine/12 bg-white p-5">
          <strong>Para a família</strong>
          <p className="text-sm text-wine/60">Vocês mandam os horários no grupo da família.</p>
        </div>
        <div className="mt-3 rounded-xl border border-wine/12 bg-white p-5">
          <strong>Para a equipe</strong>
          <p className="text-sm text-wine/60">A assessoria manda os mesmos horários para os fornecedores.</p>
        </div>
      </div>
    </div>
  );
}

function Caderno({ plan, persist }: { plan: PlanState; persist: (p: PlanState) => void }) {
  const [text, setText] = useState("");
  const [err, setErr] = useState("");
  return (
    <div className="p-6">
      <h1 className="font-display text-4xl text-wine">Anotações</h1>
      <p className="mt-2 text-wine/70">Só vocês dois leem. A assessoria não tem acesso.</p>
      {plan.notes.map((n, i) => (
        <div key={i} className="mt-4 max-w-lg rounded-xl border border-wine/12 bg-white p-5">
          <p className="text-xs text-wine/50">{n.who}</p>
          <p className="mt-1 text-wine">{n.text}</p>
        </div>
      ))}
      <textarea
        className={`${fieldCls(Boolean(err), "max-w-lg p-3")} mt-4`}
        rows={3}
        maxLength={4000}
        value={text}
        aria-invalid={Boolean(err)}
        onChange={(e) => {
          setText(e.target.value);
          if (err) setErr("");
        }}
        placeholder="Escreva um recado"
      />
      {err ? (
        <p className="mt-2 text-sm font-semibold text-wine" role="alert">
          {err}
        </p>
      ) : null}
      <button
        type="button"
        onClick={() => {
          if (!text.trim()) {
            setErr("Escreva o recado antes de salvar.");
            return;
          }
          persist({ ...plan, notes: [...plan.notes, { who: plan.p1 || "Vocês", text: text.trim() }] });
          setText("");
          setErr("");
        }}
        className="mt-3 rounded-lg bg-wine px-5 py-2 text-sm font-semibold text-white"
      >
        Salvar recado
      </button>
    </div>
  );
}

function Zap({ plan, go, months }: { plan: PlanState; go: (s: PlanScreen) => void; months: number }) {
  const task = plan.tasks.find((t) => !t.done)?.title ?? "nenhuma pendente";
  const body = `${namesOf(plan)}, faltam ${months} meses para o casamento. Tarefa da semana: ${task}.`;
  return (
    <div className="p-6">
      <h1 className="font-display text-4xl text-wine">Mensagem da semana</h1>
      <p className="mt-2 max-w-md text-wine/70">O botão abre o WhatsApp com este texto. Por enquanto o envio não é automático: vocês escolhem a conversa e mandam.</p>
      <p className="mt-6 max-w-md rounded-2xl rounded-br-sm bg-sage/15 p-4 text-wine">{body}</p>
      <a href={whatsappShareUrl(body)} target="_blank" rel="noreferrer" className="mt-6 inline-block rounded-lg bg-wine px-6 py-3 font-semibold text-white">
        Abrir o WhatsApp
      </a>
      <button type="button" onClick={() => go("tarefas")} className="ml-2 rounded-lg border border-wine/20 px-6 py-3 font-semibold text-wine">
        Voltar às tarefas
      </button>
    </div>
  );
}

function Convidado({
  plan,
  go,
  backToCouple,
}: {
  plan: PlanState;
  go: (s: PlanScreen) => void;
  backToCouple: () => void;
}) {
  return (
    <div>
      <div className="relative min-h-[50vh] overflow-hidden text-white">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={asset("/photos/ensaio.jpg")} alt="" className="absolute inset-0 h-full w-full object-cover" />
        <div className="absolute inset-0 bg-gradient-to-t from-black/80" />
        <div className="relative px-6 pb-8 pt-40">
          <p className="text-sm text-white/85">{plan.date.split("-").reverse().join("/")}</p>
          <h1 className="mt-2 font-display text-5xl">
            {namesOf(plan)}
          </h1>
        </div>
      </div>
      <div className="space-y-3 p-6">
        <p className="text-wine/70">É isto que o convidado vê ao abrir o link: confirmar presença, dar um presente e ver onde se hospedar.</p>
        <button type="button" onClick={() => go("rsvp")} className="w-full max-w-md rounded-lg bg-wine py-4 font-semibold text-white">
          Confirmar presença
        </button>
        <Link href="/demo/presentes" className="block w-full max-w-md rounded-lg bg-wine/10 py-4 text-center font-semibold text-wine">
          Dar um presente pelo PIX
        </Link>
        <button type="button" onClick={() => go("hotel")} className="w-full max-w-md rounded-lg bg-wine/10 py-4 font-semibold text-wine">
          Onde se hospedar
        </button>
        <button type="button" onClick={backToCouple} className="w-full max-w-md text-sm font-semibold text-wine/60 underline">
          Voltar para o plano do casal
        </button>
      </div>
    </div>
  );
}

function Rsvp({
  plan,
  go,
  confirmGuest,
  joao,
  flash,
}: {
  plan: PlanState;
  go: (s: PlanScreen) => void;
  confirmGuest: (id: string, extra?: Partial<PlanGuest>) => void;
  joao?: PlanGuest;
  flash: (m: string) => void;
}) {
  const [events, setEvents] = useState<string[]>(["igreja", "festa"]);
  const [meal, setMeal] = useState("carne");
  const [plusOne, setPlusOne] = useState("");
  const [err, setErr] = useState("");
  const toggle = (e: string) => {
    setErr("");
    setEvents((prev) => (prev.includes(e) ? prev.filter((x) => x !== e) : [...prev, e]));
  };
  return (
    <div className="p-6">
      <p className="text-sm text-wine/70">Casamento de {namesOf(plan)}</p>
      <h1 className="mt-1 font-display text-4xl text-wine">Em quais momentos você vai estar?</h1>
      {["igreja", "festa", "civil"].map((e) => (
        <label key={e} className="mt-3 flex items-center gap-3 border-b border-wine/10 py-3">
          <input type="checkbox" checked={events.includes(e)} onChange={() => toggle(e)} />
          {e === "igreja" ? "Cerimônia na igreja, 17h" : e === "festa" ? "Festa, 20h" : "Civil, na sexta-feira"}
        </label>
      ))}
      <label className="mt-4 block text-sm text-wine/70">Prato do jantar</label>
      <select className="mt-1 w-full max-w-md rounded-lg border border-wine/20 px-4 py-3" value={meal} onChange={(e) => setMeal(e.target.value)}>
        <option value="carne">Carne</option>
        <option value="peixe">Peixe</option>
        <option value="veg">Vegetariano</option>
      </select>
      <label className="mt-4 block text-sm text-wine/70">Vai levar acompanhante?</label>
      <input
        className="mt-1 w-full max-w-md rounded-lg border border-wine/20 px-4 py-3"
        value={plusOne}
        onChange={(e) => setPlusOne(e.target.value)}
        placeholder="Nome do acompanhante (deixe em branco se for sozinho)"
      />
      {err ? (
        <p className="mt-4 text-sm font-semibold text-wine" role="alert">
          {err}
        </p>
      ) : null}
      <button
        type="button"
        onClick={() => {
          if (!events.length) {
            setErr("Marque pelo menos um momento.");
            return;
          }
          if (joao?.status === "confirmed") {
            flash("Sua presença já estava confirmada.");
            go("convidado");
            return;
          }
          confirmGuest("joao", {
            meal,
            events,
            plusOne,
            partySize: plusOne.trim() ? 2 : 1,
          });
          flash("Presença confirmada. Os noivos já foram avisados.");
          go("convidado");
        }}
        className="mt-6 w-full max-w-md rounded-lg bg-wine py-4 font-semibold text-white"
      >
        Confirmar presença
      </button>
    </div>
  );
}

function Endereco({
  plan,
  persist,
  flash,
  go,
}: {
  plan: PlanState;
  persist: (p: PlanState) => void;
  flash: (m: string) => void;
  go: (s: PlanScreen) => void;
}) {
  const [name, setName] = useState("");
  const [addr, setAddr] = useState("");
  const [err, setErr] = useState("");
  const [bad, setBad] = useState<string[]>([]);
  return (
    <div className="p-6">
      <h1 className="font-display text-4xl text-wine">Endereço para o convite</h1>
      <p className="mt-2 max-w-md text-wine/70">Mandem esta página no grupo da família. Cada pessoa escreve o próprio nome e endereço, e ele entra na lista de convidados.</p>
      <label className="mt-6 block text-sm text-wine/70">Nome</label>
      <input
        className={fieldCls(bad.includes("name"), "max-w-md")}
        value={name}
        aria-invalid={bad.includes("name")}
        onChange={(e) => {
          setName(e.target.value);
          setBad((prev) => prev.filter((x) => x !== "name"));
          if (err) setErr("");
        }}
        placeholder="Seu nome completo"
        maxLength={120}
      />
      <label className="mt-4 block text-sm text-wine/70">Endereço</label>
      <input
        className={fieldCls(bad.includes("addr"), "max-w-md")}
        value={addr}
        aria-invalid={bad.includes("addr")}
        onChange={(e) => {
          setAddr(e.target.value);
          setBad((prev) => prev.filter((x) => x !== "addr"));
          if (err) setErr("");
        }}
        placeholder="Rua, número, bairro"
        maxLength={400}
      />
      {err ? (
        <p className="mt-3 text-sm font-semibold text-wine" role="alert">
          {err}
        </p>
      ) : null}
      <button
        type="button"
        onClick={() => {
          const who = name.trim();
          const miss = [!who && "name", !addr.trim() && "addr"].filter(Boolean) as string[];
          if (miss.length) {
            setBad(miss);
            setErr("Preencha o nome e o endereço.");
            return;
          }
          const existing = plan.guests.find((g) => g.name.toLowerCase() === who.toLowerCase());
          persist({
            ...plan,
            guests: existing
              ? plan.guests.map((g) => (g.id === existing.id ? { ...g, address: addr.trim() } : g))
              : [newGuest(who, { address: addr.trim() }), ...plan.guests],
          });
          flash(`Endereço de ${who.split(" ")[0]} salvo.`);
          setName("");
          setAddr("");
          setErr("");
          setBad([]);
        }}
        className="mt-6 rounded-lg bg-wine px-6 py-3 font-semibold text-white"
      >
        Salvar endereço
      </button>
      <button type="button" onClick={() => go("gente")} className="mt-4 text-sm font-semibold text-wine underline">
        Voltar aos convidados
      </button>
    </div>
  );
}
