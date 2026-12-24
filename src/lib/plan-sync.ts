import { emptyPlan, type PlanGuest, type PlanState } from "@/lib/planning";
import { emptyMarket, type MarketState } from "@/lib/marketplace";

/*
 * O plano do casal na conta: o que é guardado, como descobrir o que mudou e como juntar
 * com o plano que já estava no navegador. Só funções puras; quem fala com o servidor é plan-store.ts.
 */

/** Partes do marketplace que pertencem ao casal, e não ao aparelho. */
export type PlanExtra = Pick<MarketState, "compare" | "favorites" | "categoryBudget" | "dayPlan" | "checkins">;

export interface PlanBundle {
  plan: PlanState;
  extra: PlanExtra;
}

const WEDDING_KEYS = ["p1", "p2", "date", "city", "rite", "guestsTarget", "budget"] as const;
const DATA_KEYS = ["perHead", "face", "assessora", "assessoraNome", "tasks", "quotes", "notes", "hotels"] as const;
const EXTRA_KEYS = ["compare", "favorites", "categoryBudget", "dayPlan"] as const;
const GUEST_KEYS = ["name", "status", "meal", "events", "plusOne", "partySize", "table", "address"] as const;

export type WeddingPatch = Partial<Pick<PlanState, (typeof WEDDING_KEYS)[number]>>;
export type DataPatch = Partial<Pick<PlanState, (typeof DATA_KEYS)[number]> & Pick<PlanExtra, (typeof EXTRA_KEYS)[number]>>;
export type GuestFields = Pick<PlanGuest, (typeof GUEST_KEYS)[number]>;

export interface PlanPatch {
  wedding?: WeddingPatch;
  data?: DataPatch;
  guests?: { add: PlanGuest[]; change: { id: string; fields: Partial<GuestFields> }[]; remove: string[] };
  checkins?: { arrived: string[]; left: string[] };
}

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

function changed<T extends object, K extends keyof T>(before: T, after: T, keys: readonly K[]) {
  const out: Partial<Pick<T, K>> = {};
  for (const k of keys) if (!same(before[k], after[k])) out[k] = after[k];
  return out;
}

const some = (o: object) => Object.keys(o).length > 0;

export function pickExtra(m: PlanExtra): PlanExtra {
  return { compare: m.compare, favorites: m.favorites, categoryBudget: m.categoryBudget, dayPlan: m.dayPlan, checkins: m.checkins };
}

/** O que mudou entre o que está na conta e o que está na tela. null quando não mudou nada. */
export function diffPlan(before: PlanBundle, after: PlanBundle): PlanPatch | null {
  const patch: PlanPatch = {};

  const wedding: WeddingPatch = changed(before.plan, after.plan, WEDDING_KEYS);
  // Nome ou data apagados no meio da digitação não vão para a conta: o site do casal depende deles.
  if (!wedding.p1?.trim()) delete wedding.p1;
  if (!wedding.p2?.trim()) delete wedding.p2;
  if (!wedding.date || !/^20\d\d-/.test(wedding.date)) delete wedding.date;
  if (some(wedding)) patch.wedding = wedding;

  const data: DataPatch = {
    ...changed(before.plan, after.plan, DATA_KEYS),
    ...changed(before.extra, after.extra, EXTRA_KEYS),
  };
  if (some(data)) patch.data = data;

  const old = new Map(before.plan.guests.map((g) => [g.id, g]));
  const now = new Set(after.plan.guests.map((g) => g.id));
  const add = after.plan.guests.filter((g) => !old.has(g.id));
  const remove = before.plan.guests.filter((g) => !now.has(g.id)).map((g) => g.id);
  const change = after.plan.guests.flatMap((g) => {
    const prev = old.get(g.id);
    const fields = prev ? changed(prev, g, GUEST_KEYS) : {};
    return some(fields) ? [{ id: g.id, fields }] : [];
  });
  if (add.length || remove.length || change.length) patch.guests = { add, change, remove };

  // Quem saiu da lista leva a chegada junto; não precisa de aviso separado.
  const arrived = after.extra.checkins.filter((id) => !before.extra.checkins.includes(id) && now.has(id));
  const left = before.extra.checkins.filter((id) => !after.extra.checkins.includes(id) && now.has(id));
  if (arrived.length || left.length) patch.checkins = { arrived, left };

  return some(patch) ? patch : null;
}

/** O plano da conta depois que o servidor aceitou a mudança. */
export function applyPatch(b: PlanBundle, p: PlanPatch): PlanBundle {
  const { compare, favorites, categoryBudget, dayPlan, ...planData } = p.data ?? {};
  const gone = new Set(p.guests?.remove);
  const edits = new Map(p.guests?.change.map((c) => [c.id, c.fields]));
  const guests = [
    ...(p.guests?.add ?? []),
    ...b.plan.guests.filter((g) => !gone.has(g.id)).map((g) => (edits.has(g.id) ? { ...g, ...edits.get(g.id) } : g)),
  ];
  const left = new Set([...(p.checkins?.left ?? []), ...gone]);
  return {
    plan: { ...b.plan, ...p.wedding, ...planData, guests },
    extra: {
      compare: compare ?? b.extra.compare,
      favorites: favorites ?? b.extra.favorites,
      categoryBudget: categoryBudget ?? b.extra.categoryBudget,
      dayPlan: dayPlan ?? b.extra.dayPlan,
      checkins: [...b.extra.checkins.filter((id) => !left.has(id)), ...(p.checkins?.arrived ?? [])],
    },
  };
}

/** Plano de uma conta que ainda não preencheu nada. Sem orçamento de exemplo: o casal escreve o dele. */
export function emptyAccountPlan(): PlanBundle {
  return {
    plan: { ...emptyPlan(), date: "", city: "", guestsTarget: 0, budget: 0, assessoraNome: "", hotels: [] },
    extra: pickExtra(emptyMarket()),
  };
}

/* ---------- plano que já estava no navegador ---------- */

const norm = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\s+/g, " ").trim();

/** O casal mexeu de verdade neste plano, ou ele é só o que a tela já traz pronto? */
export function hasOwnContent(b: PlanBundle) {
  const { plan, extra } = b;
  return (
    plan.guests.length > 0 ||
    plan.notes.length > 0 ||
    plan.tasks.some((t) => t.done) ||
    plan.tasks.length > emptyPlan().tasks.length ||
    plan.quotes.some((q) => q.name || q.perHead) ||
    extra.favorites.length > 0 ||
    Object.keys(extra.categoryBudget).length > 0 ||
    !same(extra.dayPlan, emptyMarket().dayPlan)
  );
}

/** Convidado que veio do navegador ou de uma planilha, dentro dos limites que a conta aceita. */
export function cleanGuest(g: PlanGuest): PlanGuest {
  const int = (v: unknown, min: number, max: number) => Math.min(max, Math.max(min, Math.round(Number(v)) || min));
  return {
    ...g,
    name: g.name.trim().slice(0, 120),
    meal: (g.meal ?? "").slice(0, 300),
    events: (g.events ?? []).slice(0, 10).map((e) => e.slice(0, 40)),
    plusOne: (g.plusOne ?? "").slice(0, 200),
    partySize: int(g.partySize, 1, 50),
    table: g.table == null ? null : int(g.table, 1, 500),
    address: (g.address ?? "").slice(0, 400),
  };
}

/**
 * Junta o plano do navegador com o da conta. O que já está na conta sempre vale mais;
 * o navegador só completa o que falta. Nomes e data continuam os da conta.
 */
export function mergeLocalPlan(account: PlanBundle, local: PlanBundle, newId: () => string): PlanBundle {
  const a = account.plan;
  const l = local.plan;
  const fresh = emptyAccountPlan();
  // Sem os nomes, o casal não passou pelas perguntas: cidade, convidados e orçamento são só o exemplo da tela.
  const answered = Boolean(l.p1.trim());

  const localTasks = new Map(l.tasks.map((t) => [t.id, t]));
  const knownTasks = new Set(a.tasks.map((t) => t.id));
  const tasks = [
    ...a.tasks.map((t) => (localTasks.get(t.id)?.done ? { ...t, done: true } : t)),
    ...l.tasks.filter((t) => !knownTasks.has(t.id)),
  ];

  const byName = new Map(l.guests.map((g) => [norm(g.name), g]));
  const knownNames = new Set(a.guests.map((g) => norm(g.name)));
  const guests = [
    ...[...byName].filter(([name]) => name && !knownNames.has(name)).map(([, g]) => ({ ...cleanGuest(g), id: newId() })),
    ...a.guests.map((g) => {
      const mine = byName.get(norm(g.name));
      return mine ? { ...g, table: g.table ?? mine.table, address: g.address || mine.address, meal: g.meal || mine.meal } : g;
    }),
  ];

  const knownNotes = new Set(a.notes.map((n) => n.text));
  return {
    plan: {
      ...a,
      city: a.city || (answered ? l.city : ""),
      guestsTarget: a.guestsTarget || (answered ? l.guestsTarget : 0),
      budget: a.budget || (answered ? l.budget : 0),
      perHead: same(a.perHead, fresh.plan.perHead) ? l.perHead : a.perHead,
      quotes: a.quotes.some((q) => q.name || q.perHead) ? a.quotes : l.quotes,
      notes: [...a.notes, ...l.notes.filter((n) => !knownNotes.has(n.text))],
      tasks,
      guests,
    },
    extra: {
      ...account.extra,
      favorites: [...new Set([...account.extra.favorites, ...local.extra.favorites])],
      categoryBudget: { ...local.extra.categoryBudget, ...account.extra.categoryBudget },
      dayPlan: same(account.extra.dayPlan, fresh.extra.dayPlan) ? local.extra.dayPlan : account.extra.dayPlan,
    },
  };
}
