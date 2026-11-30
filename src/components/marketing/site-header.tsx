"use client";

import Link from "next/link";
import { Heart, Menu, X } from "lucide-react";
import { useState } from "react";
import { PLANS, CONTACT_WHATSAPP, INSTAGRAM_URL } from "@/lib/constants";

export function SiteHeader() {
  const [open, setOpen] = useState(false);

  return (
    <header className="sticky top-0 z-50 border-b border-wine/10 bg-white/90 backdrop-blur-md">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4">
        <Link href="/" className="flex items-center gap-2 font-display text-xl text-wine">
          <Heart className="h-5 w-5 fill-accent text-accent-ink" />
          NossoCasamento
        </Link>
        <nav className="hidden items-center gap-8 text-sm font-medium text-wine/80 md:flex">
          <Link href="#como-funciona" className="hover:text-wine">Como funciona</Link>
          <Link href="/planejar" className="hover:text-wine">Planejar</Link>
          <Link href="/fornecedores" className="hover:text-wine">Fornecedores</Link>
          <Link href="/criar" className="hover:text-wine">Montar o site</Link>
          <Link href="/demo" className="hover:text-wine">Ver um exemplo</Link>
          <Link href="#precos" className="hover:text-wine">Preços</Link>
          <a href={INSTAGRAM_URL} className="hover:text-wine" target="_blank" rel="noreferrer">Instagram</a>
        </nav>
        <div className="flex items-center gap-3">
          <Link href="/login" className="hidden text-sm font-medium text-wine/80 hover:text-wine sm:block">
            Entrar
          </Link>
          <Link
            href="/signup"
            className="rounded-lg bg-wine px-4 py-2 text-sm font-semibold text-white hover:bg-wine-light"
          >
            Criar site grátis
          </Link>
          <button
            className="md:hidden text-wine"
            aria-label="Menu"
            onClick={() => setOpen((v) => !v)}
          >
            {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>
      {open && (
        <nav className="space-y-3 border-t border-wine/10 px-4 py-4 md:hidden">
          <Link href="#como-funciona" className="block text-wine" onClick={() => setOpen(false)}>Como funciona</Link>
          <Link href="/planejar" className="block text-wine" onClick={() => setOpen(false)}>Planejar</Link>
          <Link href="/fornecedores" className="block text-wine" onClick={() => setOpen(false)}>Fornecedores</Link>
          <Link href="/painel-fornecedor" className="block text-wine" onClick={() => setOpen(false)}>Sou fornecedor</Link>
          <Link href="/criar" className="block text-wine" onClick={() => setOpen(false)}>Montar o site</Link>
          <Link href="/demo" className="block text-wine" onClick={() => setOpen(false)}>Ver um exemplo</Link>
          <Link href="#precos" className="block text-wine" onClick={() => setOpen(false)}>Preços</Link>
          <Link href="/contato" className="block text-wine" onClick={() => setOpen(false)}>WhatsApp</Link>
          <Link href="/login" className="block text-wine" onClick={() => setOpen(false)}>Entrar</Link>
          <a
            href={`https://wa.me/${CONTACT_WHATSAPP}`}
            className="block font-semibold text-wine"
          >
            Falar com a gente
          </a>
        </nav>
      )}
    </header>
  );
}

export function PricingCards() {
  return (
    <div className="grid gap-6 md:grid-cols-3">
      {Object.values(PLANS).map((plan) => (
        <div
          key={plan.id}
          className={`rounded-lg border p-6 ${plan.id === "essential" ? "border-wine bg-cream" : "border-wine/15 bg-white"}`}
        >
          <h3 className="font-display text-2xl text-wine">{plan.name}</h3>
          <p className="mt-2 font-display text-4xl text-wine">
            {plan.price === 0 ? "R$0" : `R$${plan.price}`}
            {plan.price > 0 && (
              <span className="font-sans text-base text-wine/60"> pagamento único</span>
            )}
          </p>
          <p className="mt-1 text-sm text-wine/70">Taxa sobre presentes: {plan.giftFeePercent.toLocaleString("pt-BR")}%</p>
          <ul className="mt-6 list-disc space-y-2 pl-4 text-sm text-wine/80">
            <li>Até {plan.maxGuests} convidados na confirmação de presença</li>
            <li>Até {plan.maxPhotos} fotos</li>
            <li>Site no ar por {plan.hostingMonths} meses</li>
            {plan.branding ? (
              <li>Com a marca NossoCasamento no rodapé</li>
            ) : (
              <li>Sem a nossa marca</li>
            )}
            {plan.passwordProtection && <li>Site com senha</li>}
            {plan.customDomain && <li>Endereço próprio .com.br</li>}
          </ul>
          <Link
            href="/signup"
            className="mt-6 block rounded-lg bg-wine py-3 text-center text-sm font-semibold text-white"
          >
            {plan.price === 0 ? "Começar grátis" : `Escolher o ${plan.name}`}
          </Link>
        </div>
      ))}
    </div>
  );
}
