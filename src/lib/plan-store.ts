"use client";

import { useSyncExternalStore } from "react";
import { MARKET_KEY, loadMarket, saveMarket } from "@/lib/marketplace";
import { PLAN_KEY, loadPlan, savePlan, type PlanState } from "@/lib/planning";
import {
  applyPatch,
  diffPlan,
  emptyAccountPlan,
  hasOwnContent,
  mergeLocalPlan,
  pickExtra,
  type PlanBundle,
  type PlanExtra,
} from "@/lib/plan-sync";

/*
 * Um plano só para o app inteiro. Com login de casal ele fica na conta (/api/plan) e aparece em
 * qualquer aparelho. Sem login, ou na prévia estática, fica no navegador.
 */

export interface PlanSnapshot extends PlanBundle {
  /** "error": o plano está na conta e o servidor não respondeu. Não mostramos um plano vazio. */
  mode: "loading" | "local" | "account" | "error";
  saving: "idle" | "saving" | "failed";
  /** Por que não salvou, quando saving é "failed". */
  problem: string;
  /** O casal usou a conta neste aparelho, mas não está mais logado. */
  signedOut: boolean;
  /** Plano que ficou neste navegador e ainda não foi para a conta. */
  offer: { guests: number; tasksDone: number; notes: number } | null;
}

/** Guarda qual conta já abriu o plano neste aparelho. */
const ACCOUNT_KEY = "nossocasamento.conta";
/** Conta para a qual o plano deste navegador já foi levado, ou dispensado. */
const RESOLVED_KEY = "nossocasamento.plano-levado";
const SAVE_DELAY = 400;
/** Espera antes de tentar de novo; dobra a cada falha, até um minuto. */
const FIRST_RETRY = 5000;
const LAST_RETRY = 60_000;
/** Limite dos navegadores para terminar um envio depois que a página fecha. */
const KEEPALIVE_LIMIT = 60_000;

const initial: PlanSnapshot = {
  ...emptyAccountPlan(),
  mode: "loading",
  saving: "idle",
  problem: "",
  signedOut: false,
  offer: null,
};

let snap = initial;
/** O que o servidor já confirmou. A diferença para o que está na tela é o que falta salvar. */
let server: PlanBundle | null = null;
let tenantId = "";
let sending = 0;
/** Muda a cada envio: uma leitura que começou antes de um envio chega velha e é refeita. */
let writes = 0;
let importing = false;
let retryDelay = FIRST_RETRY;
let timer: number | undefined;
let started = false;
const listeners = new Set<() => void>();

function set(next: Partial<PlanSnapshot>) {
  snap = { ...snap, ...next };
  listeners.forEach((l) => l());
}

const localBundle = (): PlanBundle => ({ plan: loadPlan(), extra: pickExtra(loadMarket()) });

function findOffer(id: string): PlanSnapshot["offer"] {
  if (localStorage.getItem(RESOLVED_KEY) === id) return null;
  if (!localStorage.getItem(PLAN_KEY) && !localStorage.getItem(MARKET_KEY)) return null;
  const local = localBundle();
  if (!hasOwnContent(local)) return null;
  return {
    guests: local.plan.guests.length,
    tasksDone: local.plan.tasks.filter((t) => t.done).length,
    notes: local.plan.notes.length,
  };
}

function showLocal(signedOut: boolean) {
  server = null;
  tenantId = "";
  set({ ...localBundle(), mode: "local", saving: "idle", problem: "", signedOut, offer: null });
}

export async function reloadPlan(): Promise<void> {
  const before = writes;
  const usedAccount = Boolean(localStorage.getItem(ACCOUNT_KEY));
  const giveUp = (hasAccount: boolean) => {
    // Já na tela com dados bons: uma leitura que falhou não apaga nada.
    if (snap.mode === "account") return;
    if (hasAccount) set({ mode: "error" });
    else showLocal(false);
  };

  let res: Response;
  try {
    res = await fetch("/api/plan", { cache: "no-store" });
  } catch {
    return giveUp(usedAccount);
  }
  // Sem login a resposta é 401, então um erro interno só acontece com quem tem conta.
  if (res.status >= 500 && res.status !== 503) return giveUp(true);
  if (res.status === 401 && server && diffPlan(server, snap))
    return set({ saving: "failed", signedOut: true, problem: "O login venceu." });
  if (!res.ok) return showLocal(res.status === 401 && usedAccount);

  const data = (await res.json().catch(() => null)) as ({ tenantId: string } & PlanBundle) | null;
  if (!data?.tenantId) return showLocal(false); // prévia estática: a resposta é uma página, não o plano
  if (sending || writes !== before) return sending ? undefined : reloadPlan();

  // Mudança feita enquanto a leitura vinha: continua valendo por cima do que chegou.
  const pending = server && tenantId === data.tenantId ? diffPlan(server, snap) : null;
  server = { plan: data.plan, extra: data.extra };
  tenantId = data.tenantId;
  localStorage.setItem(ACCOUNT_KEY, tenantId);
  set({ ...(pending ? applyPatch(server, pending) : server), mode: "account", signedOut: false, offer: findOffer(tenantId) });
  if (pending) schedule();
  else set({ saving: "idle", problem: "", signedOut: false });
}

function schedule(delay = SAVE_DELAY) {
  window.clearTimeout(timer);
  timer = window.setTimeout(() => void flush(), delay);
}

/** Só depois que a conta confirmou: se o envio falhar, a oferta de trazer o plano volta. */
function markResolved() {
  importing = false;
  localStorage.setItem(RESOLVED_KEY, tenantId);
}

async function flush(leaving = false): Promise<void> {
  if (snap.mode !== "account" || !server || (sending && !leaving)) return;
  const patch = diffPlan(server, snap);
  if (!patch) {
    if (importing) markResolved();
    return set({ saving: "idle", problem: "", signedOut: false });
  }

  window.clearTimeout(timer);
  const id = tenantId;
  const body = JSON.stringify({ tenantId: id, patch });
  sending++;
  writes++;
  set({ saving: "saving" });
  let res: Response | null = null;
  try {
    res = await fetch("/api/plan", {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body,
      keepalive: body.length < KEEPALIVE_LIMIT,
    });
  } catch {
    // sem conexão: tratado abaixo
  }
  sending--;
  if (tenantId !== id || !server) return;

  if (res?.ok) {
    server = applyPatch(server, patch);
    retryDelay = FIRST_RETRY;
    return flush();
  }
  if (res?.status === 409) {
    // Outra conta entrou neste navegador: o que está na tela não é dela.
    server = null;
    set({ ...initial });
    return reloadPlan();
  }
  const data = (await res?.json().catch(() => null)) as { error?: string } | null | undefined;
  const temporary = !res || res.status >= 500;
  set({ saving: "failed", signedOut: res?.status === 401, problem: temporary ? "Sem conexão com o servidor. Vamos tentar de novo sozinhos." : (data?.error ?? "Não deu para salvar.") });
  if (temporary) {
    schedule(retryDelay);
    retryDelay = Math.min(retryDelay * 2, LAST_RETRY);
  }
}

export function retryPlan() {
  if (snap.mode === "account") void flush();
  else {
    set({ mode: "loading" });
    void reloadPlan();
  }
}

/** Troca o plano na tela e guarda onde ele mora: na conta ou neste navegador. */
export function savePlanState(plan: PlanState) {
  if (snap.mode === "local") savePlan(plan);
  else if (snap.mode !== "account") return;
  set({ plan });
  if (snap.mode === "account") schedule();
}

export function saveExtra(extra: PlanExtra) {
  if (snap.mode === "local") saveMarket({ ...loadMarket(), ...extra });
  else if (snap.mode !== "account") return;
  set({ extra });
  if (snap.mode === "account") schedule();
}

/** Leva o plano deste navegador para a conta. A cópia do navegador fica onde está. */
export function importLocalPlan() {
  if (snap.mode !== "account") return;
  importing = true;
  set({ ...mergeLocalPlan(snap, localBundle(), () => crypto.randomUUID()), offer: null });
  void flush();
}

export function dismissLocalPlan() {
  markResolved();
  set({ offer: null });
}

function start() {
  if (started) return;
  started = true;
  void reloadPlan();
  window.addEventListener("storage", () => {
    if (snap.mode === "local") set(localBundle());
  });
  window.addEventListener("focus", () => {
    if (snap.mode !== "account" || sending) return;
    // Outra pessoa pode ter mexido em outro aparelho.
    void reloadPlan();
  });
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") void flush(true);
  });
  window.addEventListener("pagehide", () => void flush(true));
  window.addEventListener("beforeunload", (e) => {
    if (snap.mode === "account" && snap.saving === "failed") e.preventDefault();
  });
}

function subscribe(listener: () => void) {
  // Tela nova depois de sair de outra: o casal pode ter entrado ou saído da conta no caminho.
  if (started && listeners.size === 0 && snap.mode !== "loading") void reloadPlan();
  listeners.add(listener);
  start();
  return () => {
    listeners.delete(listener);
  };
}

export function usePlan(): PlanSnapshot {
  return useSyncExternalStore(subscribe, () => snap, () => initial);
}
