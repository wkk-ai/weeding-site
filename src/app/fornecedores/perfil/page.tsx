"use client";

import Link from "next/link";
import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { BadgeCheck, Clock } from "lucide-react";
import { asset } from "@/lib/assets";
import {
  avgStars,
  categoryBudget,
  categoryOf,
  cityOf,
  isFree,
  money,
  nowIso,
  pkgFits,
  pkgTotal,
  unitLabel,
  vendorById,
  type Thread,
  newId,
  hasResponseStats,
  responseLabel,
} from "@/lib/marketplace";
import { Card, MarketShell, Stars, btnGold, btnLine, field, useMarket, useToast } from "@/components/market/ui";

function Perfil() {
  const sp = useSearchParams();
  const router = useRouter();
  const id = sp.get("id") ?? "";
  const { m, persist, plan, ready, remote, refresh, postJson } = useMarket();
  const [sending, setSending] = useState(false);
  const { flash, node } = useToast();
  const v = vendorById(m, id);
  const [guestsRaw, setGuests] = useState<number | null>(null);
  const [dateRaw, setDate] = useState<string | null>(null);
  const [style, setStyle] = useState("");
  const [msg, setMsg] = useState("");
  const [pkgId, setPkgId] = useState("");

  if (!ready) return <MarketShell role="casal"><p className="pt-10 text-wine/60">Carregando…</p></MarketShell>;
  if (!v) {
    return (
      <MarketShell role="casal">
        <p className="pt-10 text-wine/70">Fornecedor não encontrado.</p>
        <Link href="/fornecedores" className="mt-4 inline-block font-semibold text-wine underline">
          Voltar para a busca
        </Link>
      </MarketShell>
    );
  }

  const guests = guestsRaw ?? plan.guestsTarget;
  const date = dateRaw ?? plan.date;
  const cat = categoryOf(v.category);
  const budget = categoryBudget(m, plan, cat);
  const existing = m.threads.find((t) => t.vendorId === v.id && t.status !== "recusado");
  const stars = avgStars(v);
  const crit = (k: "quality" | "punctuality" | "value" | "service") =>
    v.reviews.length ? v.reviews.reduce((s, r) => s + r[k], 0) / v.reviews.length : 0;

  const send = async () => {
    if (!isFree(v, date)) {
      flash("Este fornecedor já tem compromisso nesta data. Escolham outra data ou outro fornecedor.");
      return;
    }
    const pkg = v.packages.find((p) => p.id === pkgId);
    if (v.remote) {
      // Fornecedor de verdade: o pedido vai para o banco e o fornecedor vê no painel dele.
      if (!remote.user) {
        router.push(`/login?redirect=${encodeURIComponent(`/fornecedores/perfil?id=${v.id}`)}`);
        return;
      }
      if (!remote.couple) {
        flash("Para pedir orçamento a um fornecedor de verdade, criem antes o site do casal.");
        router.push("/signup");
        return;
      }
      setSending(true);
      const r = await postJson("/api/market/threads", {
        vendorId: v.id,
        guests,
        date,
        budget,
        style,
        packageName: pkg?.name ?? "",
        message: msg,
      });
      setSending(false);
      if (!r.ok || !r.id) {
        flash(r.error ?? "Não deu certo. Tentem de novo.");
        return;
      }
      await refresh();
      router.push(`/contratos?t=${r.id}`);
      return;
    }
    const t: Thread = {
      id: newId("t"),
      vendorId: v.id,
      status: "pedido",
      createdAt: nowIso(),
      guests,
      date,
      budget,
      style,
      messages: [
        {
          from: "sistema",
          text: `Pedido de orçamento: ${guests} convidados, ${date || "data a definir"}, ${plan.city}${pkg ? `, pacote "${pkg.name}"` : ""}${budget ? `, orçamento da categoria ${money(budget)}` : ""}${style ? `, estilo: ${style}` : ""}.`,
          at: nowIso(),
        },
        ...(msg.trim() ? [{ from: "casal" as const, text: msg.trim(), at: nowIso() }] : []),
      ],
    };
    persist({ ...m, threads: [t, ...m.threads] });
    router.push(`/contratos?t=${t.id}`);
  };

  return (
    <MarketShell role="casal">
      {node}
      <Link href="/fornecedores" className="mt-4 inline-block text-sm text-wine/70 underline">
        Voltar para a busca
      </Link>
      <div className="mt-3 grid grid-cols-1 gap-6 lg:grid-cols-[1.2fr_.8fr]">
        <div>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={asset(v.photo)} alt="" className="h-64 w-full rounded-xl object-cover md:h-80" />
          <p className="mt-4 text-xs text-wine/50">
            {cat.label} em {v.district}, {cityOf(v.city).label}
            {v.demo ? <span className="ml-1 rounded bg-cream px-1.5 py-0.5 text-[10px] uppercase tracking-wide">fornecedor de exemplo</span> : null}
          </p>
          <h1 className="mt-1 flex items-center gap-2 font-display text-4xl text-wine">
            {v.name}
            {v.verified ? <BadgeCheck className="h-6 w-6 text-sage" aria-label="Verificado" /> : null}
          </h1>
          <div className="mt-2 flex flex-wrap items-center gap-4">
            <Stars value={stars} count={v.reviews.length} />
            <span className="inline-flex items-center gap-1 text-sm text-wine/60">
              <Clock className="h-4 w-4" /> {hasResponseStats(v) ? `${responseLabel(v)} e responde ${Math.round(v.responseRate * 100)}% dos pedidos` : responseLabel(v)}
            </span>
          </div>
          <p className="mt-3 text-wine/80">{v.about}</p>

          <h2 className="mt-8 font-display text-2xl text-wine">Pacotes e preços</h2>
          <p className="text-sm text-wine/60">Os totais já consideram {guests} convidados. Escolham um pacote para mandar junto com o pedido.</p>
          <div className="mt-3 space-y-3">
            {v.packages.map((p) => {
              const fits = pkgFits(p, guests);
              return (
                <label
                  key={p.id}
                  className={`block cursor-pointer rounded-xl border bg-white p-4 ${pkgId === p.id ? "border-wine ring-2 ring-wine/15" : "border-wine/12"} ${fits ? "" : "opacity-60"}`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <input type="radio" name="pkg" className="mr-2" checked={pkgId === p.id} onChange={() => setPkgId(p.id)} />
                      <strong className="text-wine">{p.name}</strong>
                      {p.includes.length ? <p className="mt-1 text-sm text-wine/60">Inclui: {p.includes.join(", ")}.</p> : null}
                      {!fits ? (
                        <p className="mt-1 text-xs text-wine">
                          Atende de {p.minGuests ?? 0} a {p.maxGuests ?? "qualquer número de"} convidados
                        </p>
                      ) : null}
                    </div>
                    <div className="text-right">
                      <p className="text-xs text-wine/50">
                        {money(p.price)} {unitLabel(p)}
                      </p>
                      <p className="font-display text-xl text-wine">{money(pkgTotal(p, guests))}</p>
                    </div>
                  </div>
                </label>
              );
            })}
            {v.pricing === "a_partir" ? (
              <p className="text-xs text-wine/60">Este fornecedor mostra só o preço inicial. O valor final vem na proposta.</p>
            ) : null}
          </div>

          <h2 className="mt-8 font-display text-2xl text-wine">Avaliações de quem contratou</h2>
          {v.reviews.length ? (
            <>
              <div className="mt-3 grid grid-cols-2 gap-2 text-sm md:grid-cols-4">
                {[
                  ["Qualidade", crit("quality")],
                  ["Pontualidade", crit("punctuality")],
                  ["Custo-benefício", crit("value")],
                  ["Atendimento", crit("service")],
                ].map(([k, val]) => (
                  <div key={k as string} className="rounded-lg bg-cream p-3">
                    <p className="text-xs text-wine/50">{k}</p>
                    <p className="font-display text-xl text-wine">{(val as number).toFixed(1)}</p>
                  </div>
                ))}
              </div>
              <div className="mt-3 space-y-3">
                {v.reviews.map((r) => (
                  <Card key={r.id}>
                    <div className="flex items-center justify-between">
                      <strong className="text-wine">{r.author}</strong>
                      <Stars value={r.stars} />
                    </div>
                    <p className="mt-1 text-sm text-wine/80">{r.text}</p>
                    <p className="mt-1 text-xs text-wine/50">
                      {r.date.split("-").reverse().join("/")}, {r.verified ? "contratou pela plataforma" : "avaliação de exemplo"}
                    </p>
                    {r.reply ? <p className="mt-2 rounded-xl bg-cream p-3 text-sm text-wine/70">Resposta: {r.reply}</p> : null}
                  </Card>
                ))}
              </div>
            </>
          ) : (
            <p className="mt-2 text-sm text-wine/60">Ainda sem avaliações. Só quem contrata pela plataforma pode avaliar.</p>
          )}
        </div>

        <aside className="lg:sticky lg:top-24 lg:self-start">
          <Card>
            <h2 className="font-display text-2xl text-wine">Pedir orçamento</h2>
            {existing ? (
              <div className="mt-3">
                <p className="text-sm text-wine/70">Vocês já falaram com este fornecedor.</p>
                <Link href={`/contratos?t=${existing.id}`} className={`mt-3 inline-block ${btnGold}`}>
                  Abrir conversa
                </Link>
              </div>
            ) : (
              <>
                <p className="mt-1 text-sm text-wine/60">Data, cidade e número de convidados já vão preenchidos.</p>
                <label className="mt-3 block text-xs text-wine/60">
                  Data
                  <input type="date" className={field} value={date} onChange={(e) => setDate(e.target.value)} />
                </label>
                {!isFree(v, date) ? <p className="mt-1 text-xs text-accent-ink">Este fornecedor já tem compromisso nesta data.</p> : null}
                <label className="mt-3 block text-xs text-wine/60">
                  Convidados
                  <input
                    type="number"
                    min={1}
                    className={field}
                    value={guests}
                    onChange={(e) => setGuests(Math.max(1, Number(e.target.value) || 1))}
                  />
                </label>
                <label className="mt-3 block text-xs text-wine/60">
                  Estilo (opcional)
                  <input className={field} placeholder="Exemplo: ao ar livre, fim de tarde" value={style} onChange={(e) => setStyle(e.target.value)} />
                </label>
                <label className="mt-3 block text-xs text-wine/60">
                  Mensagem (opcional)
                  <textarea className={field} rows={3} value={msg} onChange={(e) => setMsg(e.target.value)} />
                </label>
                {budget ? (
                  <p className="mt-3 rounded-xl bg-cream p-3 text-xs text-wine/80">
                    No orçamento de vocês, {cat.label.toLowerCase()} tem {money(budget)} previstos.
                  </p>
                ) : null}
                <button type="button" onClick={send} disabled={sending} className={`mt-4 w-full ${btnGold}`}>
                  {sending ? "Enviando…" : "Pedir orçamento"}
                </button>
                <p className="mt-2 text-xs text-wine/50">
                  O telefone de vocês só é passado ao fornecedor se vocês aceitarem a proposta.
                </p>
              </>
            )}
            <button
              type="button"
              onClick={() => {
                const favorites = m.favorites.includes(v.id) ? m.favorites.filter((x) => x !== v.id) : [...m.favorites, v.id];
                persist({ ...m, favorites });
              }}
              className={`mt-3 w-full ${btnLine}`}
            >
              {m.favorites.includes(v.id) ? "Salvo nos favoritos" : "Salvar nos favoritos"}
            </button>
          </Card>
        </aside>
      </div>
    </MarketShell>
  );
}

export default function PerfilPage() {
  return (
    <Suspense>
      <Perfil />
    </Suspense>
  );
}
