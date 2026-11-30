"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { Heart, Star } from "lucide-react";
import { emptyPlan, loadPlan, type PlanState } from "@/lib/planning";
import { emptyMarket, loadMarket, saveMarket, type MarketState } from "@/lib/marketplace";

export function useMarket() {
  const [m, setM] = useState<MarketState>(emptyMarket);
  const [plan, setPlan] = useState<PlanState>(emptyPlan);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    // localStorage só existe no navegador; ler aqui evita diferença entre o HTML estático e o cliente.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setM(loadMarket());
    setPlan(loadPlan());
    setReady(true);
    const onStorage = () => {
      setM(loadMarket());
      setPlan(loadPlan());
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  const persist = useCallback((next: MarketState) => {
    setM(next);
    saveMarket(next);
  }, []);

  return { m, persist, plan, ready };
}

export function useToast() {
  const [toast, setToast] = useState("");
  const flash = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(""), 2600);
  }, []);
  const node = toast ? (
    <div
      role="status"
      className="nc-toast fixed left-1/2 top-4 z-[60] max-w-md -translate-x-1/2 rounded-xl bg-wine px-4 py-3 text-sm text-white shadow-lg"
    >
      {toast}
    </div>
  ) : null;
  return { flash, node };
}

type Role = "casal" | "fornecedor" | "assessoria";

const COUPLE_NAV = [
  { href: "/casal", label: "Início" },
  { href: "/fornecedores", label: "Fornecedores" },
  { href: "/contratos", label: "Contratos" },
  { href: "/dia-d", label: "Dia D" },
  { href: "/servicos", label: "Em breve" },
];

const VENDOR_NAV = [
  { href: "/painel-fornecedor", label: "Painel" },
  { href: "/painel-fornecedor/cadastro", label: "Cadastro" },
  { href: "/servicos", label: "Em breve" },
];

const PLANNER_NAV = [
  { href: "/assessoria", label: "Carteira" },
  { href: "/fornecedores", label: "Fornecedores" },
  { href: "/dia-d", label: "Dia D" },
];

function navFor(role: Role) {
  if (role === "fornecedor") return VENDOR_NAV;
  if (role === "assessoria") return PLANNER_NAV;
  return COUPLE_NAV;
}

export function MarketShell({
  role,
  children,
}: {
  role: Role;
  children: React.ReactNode;
}) {
  const path = usePathname() ?? "";
  const clean = path.replace(/^\/weeding-site/, "").replace(/\/$/, "") || "/";
  const nav = navFor(role);
  const on = (href: string) => clean === href || (href !== "/" && clean.startsWith(href + "/") && !nav.some((n) => n.href !== href && clean.startsWith(n.href)));

  return (
    <div className="min-h-screen overflow-x-clip bg-white pb-24 md:pb-10">
      <header className="sticky top-0 z-40 border-b border-wine/10 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3">
          <Link href="/" className="flex min-w-0 items-center gap-2 font-display text-lg text-wine" aria-label="NossoCasamento, início">
            <Heart className="h-4 w-4 shrink-0 fill-accent text-accent-ink" />
            <span className="hidden sm:inline">NossoCasamento</span>
          </Link>
          <nav className="hidden items-center gap-1 md:flex">
            {nav.map((n) => (
              <Link
                key={n.href}
                href={n.href}
                className={`rounded-full px-3 py-1.5 text-sm ${on(n.href) ? "bg-white font-semibold text-wine shadow-sm" : "text-wine/70 hover:text-wine"}`}
              >
                {n.label}
              </Link>
            ))}
          </nav>
          <RoleSwitch role={role} />
        </div>
      </header>
      <DemoNotice />
      <main className="mx-auto min-w-0 max-w-6xl px-4">{children}</main>
      <nav className="fixed inset-x-0 bottom-0 z-40 flex border-t border-wine/10 bg-white md:hidden">
        {nav.map((n) => (
          <Link
            key={n.href}
            href={n.href}
            className={`flex-1 py-3 text-center text-[11px] ${on(n.href) ? "font-semibold text-wine" : "text-wine/50"}`}
          >
            {n.label}
          </Link>
        ))}
      </nav>
    </div>
  );
}

function RoleSwitch({ role }: { role: Role }) {
  const opts: { id: Role; label: string; href: string }[] = [
    { id: "casal", label: "Casal", href: "/casal" },
    { id: "fornecedor", label: "Fornecedor", href: "/painel-fornecedor" },
    { id: "assessoria", label: "Assessoria", href: "/assessoria" },
  ];
  return (
    <div className="flex rounded-full bg-white p-0.5 text-xs shadow-sm" aria-label="Ver como">
      {opts.map((o) => (
        <Link
          key={o.id}
          href={o.href}
          className={`rounded-full px-2.5 py-1.5 ${role === o.id ? "bg-wine font-semibold text-white" : "text-wine/70"}`}
        >
          {o.label}
        </Link>
      ))}
    </div>
  );
}

export function DemoNotice() {
  return (
    <p className="border-b border-accent-ink/40 bg-cream px-4 py-2 text-center text-xs text-wine/80">
      Versão de demonstração. Fornecedores marcados como exemplo e seus preços são fictícios, e nenhum pagamento é cobrado.
    </p>
  );
}

export function Stars({ value, count }: { value: number; count?: number }) {
  if (!value) return <span className="text-xs text-wine/50">Sem avaliações ainda</span>;
  return (
    <span className="inline-flex items-center gap-1 text-xs text-wine/80">
      <Star className="h-3.5 w-3.5 fill-accent-ink text-accent-ink" />
      {value.toFixed(1)}
      {count != null ? <span className="text-wine/50">({count})</span> : null}
    </span>
  );
}

export function PageTitle({ title, sub }: { title: string; sub?: string }) {
  return (
    <div className="pt-8">
      <h1 className="font-display text-4xl text-wine">{title}</h1>
      {sub ? <p className="mt-2 max-w-2xl text-wine/70">{sub}</p> : null}
    </div>
  );
}

export function Card({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return <div className={`rounded-xl border border-wine/12 bg-white p-5 ${className}`}>{children}</div>;
}

export const btnGold = "rounded-lg bg-wine px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-40";
export const btnWine = "rounded-lg bg-wine-light px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-40";
export const btnLine = "rounded-lg border border-wine/25 px-5 py-2.5 text-sm font-semibold text-wine disabled:opacity-40";
export const field = "mt-1 w-full rounded-lg border border-wine/20 bg-white px-4 py-3";
