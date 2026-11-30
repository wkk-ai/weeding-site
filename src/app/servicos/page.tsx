"use client";

import { CITIES, nowIso } from "@/lib/marketplace";
import { Card, MarketShell, PageTitle, btnGold, btnLine, useMarket, useToast } from "@/components/market/ui";

const SERVICES = [
  {
    id: "antecipar",
    who: "Fornecedor",
    title: "Antecipar recebíveis",
    text: "Receber hoje o valor das parcelas que o casal ainda vai pagar. A taxa será definida pelo parceiro financeiro, depois de análise de crédito.",
    needs: "parceiro autorizado a antecipar recebíveis.",
  },
  {
    id: "credito",
    who: "Casal",
    title: "Parcelar o casamento",
    text: "Juntar as parcelas de todos os fornecedores num único crédito, com uma parcela por mês.",
    needs: "instituição financeira parceira e análise de crédito.",
  },
  {
    id: "seguro",
    who: "Casal",
    title: "Seguro do evento",
    text: "Cobertura em caso de cancelamento, remarcação ou fornecedor que não comparece.",
    needs: "seguradora parceira com produto para eventos.",
  },
  {
    id: "lua-de-mel",
    who: "Casal",
    title: "Lua de mel",
    text: "Pacotes de agências parceiras que os convidados podem dar como cota na lista de presentes.",
    needs: "agências de viagem parceiras.",
  },
];

export default function ServicosPage() {
  const { m, persist, ready } = useMarket();
  const { flash, node } = useToast();
  const joined = (s: string) => m.waitlist.some((w) => w.service === s);
  const join = (s: string, label: string) => {
    if (joined(s)) return;
    persist({ ...m, waitlist: [...m.waitlist, { service: s, at: nowIso() }] });
    flash(`Pronto. Avisaremos quando ${label} estiver disponível.`);
  };

  return (
    <MarketShell role="casal">
      {node}
      <PageTitle title="Próximos serviços"
        sub="Serviços que dependem de parceiros e ainda não estão disponíveis. Os valores só vão aparecer quando cada parceria estiver fechada."
      />
      <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2">
        {SERVICES.map((s) => (
          <div id={s.id} key={s.id} className="scroll-mt-24">
            <Card className="h-full">
              <p className="text-xs text-wine/50">Para {s.who.toLowerCase()}</p>
              <p className="font-display text-2xl text-wine">{s.title}</p>
              <p className="mt-2 text-sm text-wine/80">{s.text}</p>
              <p className="mt-2 text-xs text-wine/60">Depende de {s.needs}</p>
              <button type="button" disabled={!ready} onClick={() => join(s.id, s.title)} className={`mt-4 ${joined(s.id) ? btnLine : btnGold}`}>
                {joined(s.id) ? "Vamos avisar vocês" : "Avisar quando abrir"}
              </button>
            </Card>
          </div>
        ))}
      </div>

      <h2 className="mt-10 font-display text-3xl text-wine">Cidades</h2>
      <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {CITIES.map((c) => {
          const key = `cidade:${c.id}`;
          return (
            <Card key={c.id}>
              <strong className="text-wine">{c.label}</strong>
              <p className="text-xs text-wine/60">{c.phase === 2 ? "Disponível" : c.phase === 3 ? "Em lançamento" : "Em breve"}</p>
              {c.phase === 4 ? (
                <button type="button" disabled={!ready} onClick={() => join(key, c.label)} className={`mt-3 ${joined(key) ? btnLine : btnGold}`}>
                  {joined(key) ? "Vamos avisar vocês" : "Avisar quando abrir"}
                </button>
              ) : null}
            </Card>
          );
        })}
      </div>
    </MarketShell>
  );
}
