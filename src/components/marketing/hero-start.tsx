"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { loadDraft, saveDraft } from "@/lib/criar-draft";
import { slugify } from "@/lib/utils";

export function HeroStart() {
  const router = useRouter();
  const [p1, setP1] = useState("");
  const [p2, setP2] = useState("");
  const [date, setDate] = useState("");
  const [tried, setTried] = useState(false);
  const missing = !p1.trim() || !p2.trim();

  const start = (e: React.FormEvent) => {
    e.preventDefault();
    setTried(true);
    if (missing) return;
    const d = loadDraft();
    saveDraft({
      ...d,
      couple: {
        ...d.couple,
        partner1: p1.trim(),
        partner2: p2.trim(),
        weddingDate: date || d.couple.weddingDate,
        slug: slugify(`${p1.trim()}-${p2.trim()}`),
      },
      updatedAt: new Date().toISOString(),
    });
    router.push("/criar");
  };

  const input =
    "w-full rounded-lg border border-white/40 bg-white/95 px-4 py-3 text-wine placeholder:text-wine/45 focus:border-white focus:outline-none";

  return (
    <form onSubmit={start} className="mt-10 max-w-2xl rounded-2xl bg-black/35 p-4 backdrop-blur-sm sm:p-5" noValidate>
      <p className="text-sm text-white/90">Comece pelo site. Escrevam os nomes de vocês:</p>
      <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-[1fr_1fr_auto]">
        <label className="sr-only" htmlFor="hero-p1">Primeiro nome</label>
        <input id="hero-p1" className={input} placeholder="Marina" value={p1} onChange={(e) => setP1(e.target.value)} />
        <label className="sr-only" htmlFor="hero-p2">Segundo nome</label>
        <input id="hero-p2" className={input} placeholder="Thiago" value={p2} onChange={(e) => setP2(e.target.value)} />
        <label className="sr-only" htmlFor="hero-date">Data do casamento</label>
        <input id="hero-date" type="date" className={`${input} sm:w-44`} value={date} onChange={(e) => setDate(e.target.value)} />
      </div>
      {tried && missing ? <p className="mt-2 text-sm text-accent">Escrevam os dois nomes para montar o site.</p> : null}
      <button type="submit" className="mt-3 w-full rounded-lg bg-accent px-6 py-3.5 font-semibold text-wine sm:w-auto">
        Montar o nosso site
      </button>
      <p className="mt-2 text-xs text-white/70">É grátis, e dá para mudar tudo depois.</p>
    </form>
  );
}
