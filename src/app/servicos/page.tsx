"use client";

import { CITIES, nowIso } from "@/lib/marketplace";
import { Card, MarketShell, PageTitle, btnGold, btnLine, useMarket, useToast } from "@/components/market/ui";

const SERVICES = [
  {
    id: "antecipar",
    who: "Fornecedor",
    title: "Antecipar recebíveis",
    text: "Receber hoje as parcelas que o casal ainda vai pagar. Taxa definida pelo parceiro financeiro, após análise de crédito.",
    needs: "Parceiro com licença para antecipação.",
  },
  {
    id: "credito",
    who: "Casal",
    title: "Parcelar o casamento",
    text: "Juntar as parcelas de todos os fornecedores num crédito só, com uma parcela por mês.",
    needs: "Instituição financeira parceira e análise de crédito.",
  },
  {
    id: "seguro",
    who: "Casal",
    title: "Seguro do evento",
    text: "Cobertura para cancelamento, remarcação e fornecedor que não aparece.",
    needs: "Seguradora parceira com produto para eventos.",
  },
  {
    id: "lua-de-mel",
    who: "Casal",
    title: "Lua de mel",
    text: "Pacotes de agências parceiras que podem virar cota na lista de presentes.",
    needs: "Agências de viagem parceiras.",
  },
];

export default function ServicosPage() {
  const { m, persist, ready } = useMarket();
  const { flash, node } = useToast();
  const joined = (s: string) => m.waitlist.some((w) => w.service === s);
  const join = (s: string, label: string) => {
    if (joined(s)) return;
    persist({ ...m, waitlist: [...m.waitlist, { service: s, at: nowIso() }] });
    flash(`Na lista: ${label}. Avisamos quando abrir.`);
  };

  return (
    <MarketShell role="casal">
      {node}
      <PageTitle
        kicker="Em breve"
        title="O que vem depois."
        sub="Serviços que dependem de parceiros reais. Nenhuma taxa aparece aqui até o parceiro estar fechado."
      />
      <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2">
        {SERVICES.map((s) => (
          <div id={s.id} key={s.id} className="scroll-mt-24">
            <Card className="h-full">
              <p className="text-xs uppercase tracking-wide text-wine/50">Para {s.who.toLowerCase()}</p>
              <p className="font-serif text-2xl italic text-wine">{s.title}</p>
              <p className="mt-2 text-sm text-wine/80">{s.text}</p>
              <p className="mt-2 text-xs text-wine/50">Precisa: {s.needs}</p>
              <button type="button" disabled={!ready} onClick={() => join(s.id, s.title)} className={`mt-4 ${joined(s.id) ? btnLine : btnGold}`}>
                {joined(s.id) ? "Na lista" : "Quero quando abrir"}
              </button>
            </Card>
          </div>
        ))}
      </div>

      <h2 className="mt-10 font-serif text-3xl italic text-wine">Cidades</h2>
      <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {CITIES.map((c) => {
          const key = `cidade:${c.id}`;
          return (
            <Card key={c.id}>
              <strong className="text-wine">{c.label}</strong>
              <p className="text-xs text-wine/60">{c.phase === 2 ? "Aberta" : c.phase === 3 ? "Em lançamento" : "Em breve"}</p>
              {c.phase === 4 ? (
                <button type="button" disabled={!ready} onClick={() => join(key, c.label)} className={`mt-3 ${joined(key) ? btnLine : btnGold}`}>
                  {joined(key) ? "Na lista" : "Avisar quando abrir"}
                </button>
              ) : null}
            </Card>
          );
        })}
      </div>
    </MarketShell>
  );
}
