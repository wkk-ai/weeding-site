"use client";

import Link from "next/link";
import { Suspense, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { BadgeCheck, Clock, X } from "lucide-react";
import { asset } from "@/lib/assets";
import {
  CATEGORIES,
  CITIES,
  allVendors,
  avgStars,
  categoryOf,
  cityIdFromPlan,
  cityOf,
  fromPrice,
  isFree,
  money,
  pkgFits,
  pkgTotal,
  rankScore,
  unitLabel,
  type CategoryId,
  type Vendor,
  hasResponseStats,
  responseLabel,
} from "@/lib/marketplace";
import { MarketShell, Stars, btnGold, btnLine, btnWine, useMarket, useToast } from "@/components/market/ui";

type Sort = "relevancia" | "preco" | "avaliacao" | "resposta";

function Busca() {
  const sp = useSearchParams();
  const { m, persist, plan, ready } = useMarket();
  const { flash, node } = useToast();
  const [cat, setCat] = useState<CategoryId | "todas">((sp.get("cat") as CategoryId) || "todas");
  const [guestsRaw, setGuests] = useState<number | null>(null);
  const [dateRaw, setDate] = useState<string | null>(null);
  const [cityRaw, setCity] = useState<string | null>(null);
  const [max, setMax] = useState<number>(0);
  const [onlyFree, setOnlyFree] = useState(true);
  const [onlyPrice, setOnlyPrice] = useState(false);
  const [sort, setSort] = useState<Sort>("relevancia");
  const [showCompare, setShowCompare] = useState(false);

  const guests = guestsRaw ?? plan.guestsTarget ?? 120;
  const date = dateRaw ?? plan.date ?? "";
  const city = cityRaw ?? (ready ? m.city || cityIdFromPlan(plan) : "sao-paulo");
  const cityInfo = cityOf(city);

  const list = useMemo(() => {
    let vs = allVendors(m).filter((v) => v.city === city);
    if (cat !== "todas") vs = vs.filter((v) => v.category === cat);
    vs = vs.filter((v) => guests >= v.capacityMin && guests <= v.capacityMax);
    if (onlyFree) vs = vs.filter((v) => isFree(v, date));
    if (onlyPrice) vs = vs.filter((v) => v.pricing === "completo");
    if (max) vs = vs.filter((v) => fromPrice(v, guests) <= max);
    const by: Record<Sort, (a: Vendor, b: Vendor) => number> = {
      relevancia: (a, b) => rankScore(b) - rankScore(a),
      preco: (a, b) => fromPrice(a, guests) - fromPrice(b, guests),
      avaliacao: (a, b) => avgStars(b) - avgStars(a),
      resposta: (a, b) => (hasResponseStats(a) ? a.responseHours : 999) - (hasResponseStats(b) ? b.responseHours : 999),
    };
    return vs.sort(by[sort]);
  }, [m, city, cat, guests, onlyFree, onlyPrice, max, sort, date]);

  const compareVendors = m.compare.map((id) => allVendors(m).find((v) => v.id === id)).filter(Boolean) as Vendor[];

  const toggleCompare = (id: string) => {
    if (m.compare.includes(id)) {
      persist({ ...m, compare: m.compare.filter((x) => x !== id) });
      return;
    }
    if (m.compare.length >= 3) {
      flash("Dá para comparar até 3 fornecedores. Tirem um da comparação antes de incluir outro.");
      return;
    }
    persist({ ...m, compare: [...m.compare, id] });
  };

  const joinWaitlist = () => {
    persist({ ...m, waitlist: [...m.waitlist, { service: `cidade:${city}`, at: new Date().toISOString() }] });
    flash(`Anotado. Avisamos quando ${cityInfo.label} abrir.`);
  };

  return (
    <MarketShell role="casal">
      {node}
      <div className="pt-6">
        <h1 className="font-display text-4xl text-wine">Fornecedores para {guests} convidados</h1>
        <p className="mt-2 max-w-2xl text-wine/70">
          O valor de cada fornecedor já está calculado para o número de convidados de vocês. Quem mostra o preço completo aparece primeiro na lista.
        </p>
      </div>

      <section className="mt-5 grid grid-cols-1 gap-3 rounded-xl bg-cream p-4 md:grid-cols-5">
        <label className="text-xs text-wine/60">
          Cidade
          <select
            value={city}
            onChange={(e) => {
              setCity(e.target.value);
              persist({ ...m, city: e.target.value });
            }}
            className="mt-1 w-full rounded-xl border border-wine/15 bg-white px-3 py-2.5 text-sm text-wine"
          >
            {CITIES.map((c) => (
              <option key={c.id} value={c.id}>
                {c.label}
                {c.phase === 4 ? " (em breve)" : ""}
              </option>
            ))}
          </select>
        </label>
        <label className="text-xs text-wine/60">
          Convidados
          <input
            type="number"
            min={1}
            value={guests}
            onChange={(e) => setGuests(Math.max(1, Number(e.target.value) || 1))}
            className="mt-1 w-full rounded-xl border border-wine/15 px-3 py-2.5 text-sm text-wine"
          />
        </label>
        <label className="text-xs text-wine/60">
          Data
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="mt-1 w-full rounded-xl border border-wine/15 px-3 py-2.5 text-sm text-wine"
          />
        </label>
        <label className="text-xs text-wine/60">
          Valor máximo (R$)
          <input
            type="number"
            min={0}
            step={500}
            placeholder="sem teto"
            value={max || ""}
            onChange={(e) => setMax(Number(e.target.value) || 0)}
            className="mt-1 w-full rounded-xl border border-wine/15 px-3 py-2.5 text-sm text-wine"
          />
        </label>
        <label className="text-xs text-wine/60">
          Ordenar
          <select
            value={sort}
            onChange={(e) => setSort(e.target.value as Sort)}
            className="mt-1 w-full rounded-xl border border-wine/15 bg-white px-3 py-2.5 text-sm text-wine"
          >
            <option value="relevancia">Mais bem avaliados e rápidos</option>
            <option value="preco">Menor preço</option>
            <option value="avaliacao">Melhor avaliação</option>
            <option value="resposta">Resposta mais rápida</option>
          </select>
        </label>
        <div className="flex flex-wrap gap-4 text-sm text-wine/80 md:col-span-5">
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={onlyFree} onChange={(e) => setOnlyFree(e.target.checked)} />
            Mostrar só quem tem a data livre
          </label>
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={onlyPrice} onChange={(e) => setOnlyPrice(e.target.checked)} />
            Mostrar só quem tem preço completo
          </label>
        </div>
      </section>

      <div className="mt-4 flex gap-2 overflow-x-auto pb-1">
        {[{ id: "todas" as const, label: "Todas" }, ...CATEGORIES].map((c) => (
          <button
            key={c.id}
            type="button"
            onClick={() => setCat(c.id)}
            className={`shrink-0 rounded-lg px-4 py-2 text-sm ${cat === c.id ? "bg-wine font-semibold text-white" : "border border-wine/15 bg-white text-wine/80"}`}
          >
            {c.label}
          </button>
        ))}
      </div>

      {cityInfo.phase === 4 ? (
        <div className="mt-6 rounded-xl bg-cream p-6">
          <p className="font-display text-2xl text-wine">{cityInfo.label} ainda não está disponível.</p>
          <p className="mt-2 text-sm text-wine/70">
            Abrimos uma cidade de cada vez, depois de reunir fornecedores com preço. Deixem o contato e avisamos quando abrir.
          </p>
          <button type="button" onClick={joinWaitlist} className={`mt-4 ${btnGold}`}>
            Avisar quando abrir
          </button>
        </div>
      ) : (
        <>
          <p className="mt-4 text-sm text-wine/60">
            {list.length} {list.length === 1 ? "fornecedor" : "fornecedores"} em {cityInfo.label}
            {cityInfo.phase === 3 ? " (cidade em fase de lançamento)" : ""}
          </p>
          <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {list.map((v) => (
              <VendorCard
                key={v.id}
                v={v}
                guests={guests}
                date={date}
                comparing={m.compare.includes(v.id)}
                onCompare={() => toggleCompare(v.id)}
              />
            ))}
          </div>
          {!list.length ? (
            <p className="mt-6 rounded-xl bg-cream p-6 text-wine/70">
              Nenhum fornecedor com esses filtros. Tentem outra data ou aumentem o valor máximo.
            </p>
          ) : null}
        </>
      )}

      {compareVendors.length ? (
        <div className="fixed inset-x-0 bottom-14 z-30 px-4 md:bottom-4">
          <div className="mx-auto flex max-w-3xl items-center justify-between gap-3 rounded-2xl bg-wine px-4 py-3 text-white shadow-lg">
            <span className="text-sm">{compareVendors.length} selecionados para comparar</span>
            <div className="flex gap-2">
              <button type="button" onClick={() => persist({ ...m, compare: [] })} className="rounded-full border border-white/40 px-4 py-2 text-sm">
                Limpar
              </button>
              <button type="button" onClick={() => setShowCompare(true)} className="rounded-lg bg-wine px-4 py-2 text-sm font-semibold text-white">
                Comparar
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {showCompare ? (
        <CompareSheet vendors={compareVendors} guests={guests} date={date} onClose={() => setShowCompare(false)} />
      ) : null}
    </MarketShell>
  );
}

function VendorCard({
  v,
  guests,
  date,
  comparing,
  onCompare,
}: {
  v: Vendor;
  guests: number;
  date: string;
  comparing: boolean;
  onCompare: () => void;
}) {
  const price = fromPrice(v, guests);
  return (
    <article className="overflow-hidden rounded-xl border border-wine/12 bg-white">
      <Link href={`/fornecedores/perfil?id=${v.id}`} className="block">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={asset(v.photo)} alt="" className="h-40 w-full object-cover" />
      </Link>
      <div className="p-4">
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="text-xs text-wine/50">
              {categoryOf(v.category).label}, {v.district}
              {v.demo ? <span className="ml-1 rounded bg-cream px-1.5 py-0.5 text-[10px] uppercase tracking-wide">exemplo</span> : null}
            </p>
            <Link href={`/fornecedores/perfil?id=${v.id}`} className="font-display text-xl text-wine">
              {v.name}
            </Link>
          </div>
          {v.verified ? <BadgeCheck className="h-5 w-5 shrink-0 text-sage" aria-label="Verificado" /> : null}
        </div>
        <div className="mt-1 flex flex-wrap items-center gap-3">
          <Stars value={avgStars(v)} count={v.reviews.length} />
          <span className="inline-flex items-center gap-1 text-xs text-wine/60">
            <Clock className="h-3.5 w-3.5" /> {responseLabel(v)}
          </span>
        </div>
        <p className="mt-3 text-xs text-wine/50">
          {v.pricing === "completo" ? `Total para ${guests} convidados` : "A partir de"}
        </p>
        <p className="font-display text-2xl text-wine">{money(price)}</p>
        {date && !isFree(v, date) ? <p className="text-xs text-wine">Ocupado em {date}</p> : null}
        <div className="mt-3 flex gap-2">
          <Link href={`/fornecedores/perfil?id=${v.id}`} className={btnWine}>
            Ver detalhes
          </Link>
          <button type="button" onClick={onCompare} className={comparing ? btnGold : btnLine}>
            {comparing ? "Tirar da comparação" : "Comparar"}
          </button>
        </div>
      </div>
    </article>
  );
}

function CompareSheet({ vendors, guests, date, onClose }: { vendors: Vendor[]; guests: number; date: string; onClose: () => void }) {
  const rows: { label: string; get: (v: Vendor) => React.ReactNode }[] = [
    { label: "Categoria", get: (v) => categoryOf(v.category).label },
    { label: `Total para ${guests}`, get: (v) => <strong>{money(fromPrice(v, guests))}</strong> },
    { label: "Tipo de preço", get: (v) => (v.pricing === "completo" ? "Completo" : "A partir de") },
    { label: "Data livre", get: (v) => (isFree(v, date) ? "Sim" : "Não") },
    { label: "Avaliação", get: (v) => <Stars value={avgStars(v)} count={v.reviews.length} /> },
    { label: "Tempo de resposta", get: (v) => (hasResponseStats(v) ? `${v.responseHours}h` : "Ainda não medido") },
    { label: "Verificado", get: (v) => (v.verified ? "Sim" : "Não") },
    { label: "Capacidade", get: (v) => (v.capacityMax >= 9999 ? "Sem limite" : `${v.capacityMin} a ${v.capacityMax} convidados`) },
    {
      label: "Pacotes",
      get: (v) => (
        <ul className="space-y-1">
          {v.packages.map((p) => (
            <li key={p.id} className={pkgFits(p, guests) ? "" : "text-wine/40"}>
              {p.name}: {money(p.price)} {unitLabel(p)}
              {p.unit === "por_pessoa" ? ` (${money(pkgTotal(p, guests))})` : ""}
            </li>
          ))}
        </ul>
      ),
    },
  ];
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 md:items-center" onClick={onClose}>
      <div className="max-h-[90vh] w-full max-w-4xl overflow-auto rounded-t-2xl bg-white p-5 md:rounded-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between">
          <h2 className="font-display text-3xl text-wine">Comparação</h2>
          <button type="button" onClick={onClose} aria-label="Fechar" className="text-wine">
            <X className="h-6 w-6" />
          </button>
        </div>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[560px] text-left text-sm">
            <thead>
              <tr>
                <th className="w-32 p-2" />
                {vendors.map((v) => (
                  <th key={v.id} className="p-2 font-display text-lg font-normal text-wine">
                    <Link href={`/fornecedores/perfil?id=${v.id}`} className="underline">
                      {v.name}
                    </Link>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.label} className="border-t border-wine/10 align-top">
                  <td className="p-2 text-xs text-wine/50">{r.label}</td>
                  {vendors.map((v) => (
                    <td key={v.id} className="p-2 text-wine/90">
                      {r.get(v)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

export default function FornecedoresPage() {
  return (
    <Suspense>
      <Busca />
    </Suspense>
  );
}
