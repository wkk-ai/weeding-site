"use client";

import Link from "next/link";
import { dismissLocalPlan, importLocalPlan, retryPlan, usePlan } from "@/lib/plan-store";

const box = "mt-6 rounded-xl border border-wine/15 bg-white p-4 text-sm text-wine";
const solid = "rounded-lg bg-wine px-4 py-2 font-semibold text-white";
const line = "rounded-lg border border-wine/25 px-4 py-2 font-semibold text-wine";

const LOGIN = `/login?redirect=${encodeURIComponent("/planejar?porta=hoje")}`;

const count = (n: number, one: string, many: string) => (n ? `${n} ${n === 1 ? one : many}` : "");

/** Avisos sobre onde o plano está salvo. Não mostra nada quando está tudo certo. */
export function PlanNotice() {
  const { mode, saving, problem, signedOut, offer } = usePlan();

  if (mode === "error")
    return (
      <div className={box} role="alert">
        <p>Não deu para abrir o plano de vocês agora. Nada foi perdido.</p>
        <button type="button" onClick={retryPlan} className={`mt-3 ${solid}`}>
          Tentar de novo
        </button>
      </div>
    );

  if (saving === "failed")
    return (
      <div className={box} role="alert">
        <p>A última mudança ainda não foi salva. {problem}</p>
        {signedOut ? (
          <Link href={LOGIN} className={`mt-3 inline-block ${line}`}>
            Entrar na conta
          </Link>
        ) : (
          <button type="button" onClick={retryPlan} className={`mt-3 ${line}`}>
            Salvar agora
          </button>
        )}
      </div>
    );

  if (signedOut)
    return (
      <div className={box}>
        <p>
          Vocês não estão na conta. O que aparece aqui fica só neste navegador.{" "}
          <Link href={LOGIN} className="font-semibold underline">
            Entrar na conta
          </Link>
        </p>
      </div>
    );

  if (!offer) return null;
  const parts = [
    count(offer.guests, "convidado", "convidados"),
    count(offer.tasksDone, "tarefa feita", "tarefas feitas"),
    count(offer.notes, "anotação", "anotações"),
  ].filter(Boolean);
  const has = parts.length > 1 ? `${parts.slice(0, -1).join(", ")} e ${parts.at(-1)}` : parts[0];
  return (
    <div className={box}>
      <p className="font-semibold">Há um plano guardado só neste navegador</p>
      <p className="mt-1 text-wine/70">
        {has ? `Ele tem ${has}. ` : ""}Podemos juntar com o da conta, sem repetir convidados.
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" onClick={importLocalPlan} className={solid}>
          Trazer para a conta
        </button>
        <button type="button" onClick={dismissLocalPlan} className={line}>
          Não trazer
        </button>
      </div>
    </div>
  );
}
