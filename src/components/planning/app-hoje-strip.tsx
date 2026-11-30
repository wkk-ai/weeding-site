"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { loadPlan, money, monthsUntil, nextAction } from "@/lib/planning";

export function AppHojeStrip({
  names,
  confirmed,
  guests,
  funded,
}: {
  names: string;
  city: string;
  confirmed: number;
  guests: number;
  funded: number;
}) {
  const [title, setTitle] = useState("Fechar o espaço");
  const [months, setMonths] = useState(11);
  const [teto, setTeto] = useState("");

  useEffect(() => {
    const p = loadPlan();
    setTitle(nextAction(p).title);
    setMonths(monthsUntil(p.date));
    setTeto(money(p.budget));
  }, []);

  return (
    <section className="rounded-xl bg-wine px-6 py-8 text-white">
      <p className="text-sm text-white/75">Próximo passo de {names}</p>
      <h2 className="mt-2 font-display text-4xl">{title}</h2>
      <p className="mt-2 text-white/75">
        Faltam {months} meses. {confirmed} de {guests} convidados confirmaram. Presentes recebidos: {money(funded / 100)}. Orçamento: {teto}.
      </p>
      <div className="mt-6 flex flex-wrap gap-3">
        <Link href="/planejar?porta=hoje" className="rounded-lg bg-wine px-6 py-3 font-semibold text-white">
          Abrir o planejamento
        </Link>
        <Link href="/app/convidados" className="rounded-lg border border-white/40 px-6 py-3 font-semibold">
          Ver convidados
        </Link>
      </div>
    </section>
  );
}
