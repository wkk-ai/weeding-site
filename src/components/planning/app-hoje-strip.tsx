"use client";

import Link from "next/link";
import { money, monthsUntil, nextAction } from "@/lib/planning";
import { usePlan } from "@/lib/plan-store";

export function AppHojeStrip({
  names,
  confirmed,
  guests,
  funded,
  weddingDate,
}: {
  names: string;
  city: string;
  /** Data do casamento cadastrada pelo casal (AAAA-MM-DD). */
  weddingDate: string;
  confirmed: number;
  guests: number;
  funded: number;
}) {
  const { mode, plan } = usePlan();
  const months = monthsUntil(weddingDate);
  // Só o plano da conta: o do navegador pode ser o de exemplo.
  const mine = mode === "account" ? plan : null;

  return (
    <section className="rounded-xl bg-wine px-6 py-8 text-white">
      <p className="text-sm text-white/75">Próximo passo de {names}</p>
      <h2 className="mt-2 min-h-[1.25em] font-display text-4xl">{mine ? (nextAction(mine)?.title ?? "Todas as tarefas feitas") : mode === "loading" ? "" : "Abrir o planejamento"}</h2>
      <p className="mt-2 text-white/75">
        Faltam {months} meses. {confirmed} de {guests} convidados confirmaram. Presentes recebidos: {money(funded / 100)}.
        {mine?.budget ? ` Orçamento: ${money(mine.budget)}.` : ""}
      </p>
      <div className="mt-6 flex flex-wrap gap-3">
        <Link href="/planejar?porta=hoje" className="rounded-lg bg-white px-6 py-3 font-semibold text-wine">
          Abrir o planejamento
        </Link>
        <Link href="/app/convidados" className="rounded-lg border border-white/40 px-6 py-3 font-semibold">
          Ver convidados
        </Link>
      </div>
    </section>
  );
}
