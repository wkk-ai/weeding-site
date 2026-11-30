"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CATEGORIES, CITIES, newId, nowIso, type CategoryId, type PriceUnit, type Vendor } from "@/lib/marketplace";
import { Card, MarketShell, PageTitle, btnGold, field, useMarket, useToast } from "@/components/market/ui";

function onlyDigits(s: string) {
  return s.replace(/\D/g, "");
}

/** Dígitos verificadores do CNPJ (regra pública da Receita). Não consulta a Receita. */
function validCnpj(raw: string) {
  const c = onlyDigits(raw);
  if (c.length !== 14 || /^(\d)\1+$/.test(c)) return false;
  const calc = (len: number) => {
    const w = len === 12 ? [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2] : [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
    const sum = w.reduce((s, x, i) => s + x * Number(c[i]), 0);
    const r = sum % 11;
    return r < 2 ? 0 : 11 - r;
  };
  return calc(12) === Number(c[12]) && calc(13) === Number(c[13]);
}

export default function CadastroPage() {
  const router = useRouter();
  const { m, persist } = useMarket();
  const { flash, node } = useToast();
  const [f, setF] = useState({
    name: "",
    cnpj: "",
    category: "foto" as CategoryId,
    city: "sao-paulo",
    district: "",
    capacityMin: 0,
    capacityMax: 300,
    about: "",
    instagram: "",
    pkgName: "",
    pkgUnit: "fixo" as PriceUnit,
    pkgPrice: 0,
    refs: "",
  });
  const [tried, setTried] = useState(false);
  const set = (patch: Partial<typeof f>) => setF({ ...f, ...patch });

  const errors = {
    name: !f.name.trim(),
    cnpj: !validCnpj(f.cnpj),
    district: !f.district.trim(),
    pkg: !f.pkgName.trim() || f.pkgPrice <= 0,
  };
  const bad = Object.values(errors).some(Boolean);

  const save = () => {
    setTried(true);
    if (bad) {
      flash("Preencham os campos destacados.");
      return;
    }
    const id = newId("meu");
    const v: Vendor = {
      id,
      name: f.name.trim(),
      category: f.category,
      city: f.city,
      district: f.district.trim(),
      capacityMin: f.capacityMin,
      capacityMax: f.capacityMax || 9999,
      pricing: "completo",
      packages: [{ id: "pacote-1", name: f.pkgName.trim(), unit: f.pkgUnit, price: f.pkgPrice, includes: [] }],
      blockedDates: [],
      responseHours: 24,
      responseRate: 1,
      verified: false,
      pro: false,
      about: f.about.trim(),
      photo: "/photos/flores.jpg",
      reviews: [],
      demo: false,
      createdByUser: true,
    };
    persist({
      ...m,
      customVendors: [...m.customVendors, v],
      actingVendorId: id,
      waitlist: f.refs.trim() ? [...m.waitlist, { service: `verificacao:${id}`, at: nowIso() }] : m.waitlist,
    });
    router.push("/painel-fornecedor");
  };

  const cls = (b: boolean) => `${field} ${tried && b ? "border-wine ring-2 ring-wine/30" : ""}`;

  return (
    <MarketShell role="fornecedor">
      {node}
      <PageTitle title="Criar vitrine de fornecedor"
        sub="A vitrine é grátis. A comissão só é cobrada quando um contrato é fechado pela plataforma. Nesta demonstração, o cadastro fica salvo só neste aparelho."
      />
      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <p className="font-display text-2xl text-wine">Empresa</p>
          <label className="mt-3 block text-xs text-wine/60">
            Nome na vitrine
            <input className={cls(errors.name)} value={f.name} onChange={(e) => set({ name: e.target.value })} />
          </label>
          <label className="mt-3 block text-xs text-wine/60">
            CNPJ ou MEI
            <input inputMode="numeric" className={cls(errors.cnpj)} placeholder="00.000.000/0000-00" value={f.cnpj} onChange={(e) => set({ cnpj: e.target.value })} />
            {tried && errors.cnpj ? <span className="mt-1 block text-wine">Este CNPJ não é válido. Confira os números.</span> : null}
          </label>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <label className="text-xs text-wine/60">
              Categoria
              <select className={field} value={f.category} onChange={(e) => set({ category: e.target.value as CategoryId })}>
                {CATEGORIES.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-xs text-wine/60">
              Cidade
              <select className={field} value={f.city} onChange={(e) => set({ city: e.target.value })}>
                {CITIES.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <label className="mt-3 block text-xs text-wine/60">
            Bairro
            <input className={cls(errors.district)} value={f.district} onChange={(e) => set({ district: e.target.value })} />
          </label>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <label className="text-xs text-wine/60">
              Mínimo de convidados
              <input type="number" className={field} value={f.capacityMin} onChange={(e) => set({ capacityMin: Number(e.target.value) || 0 })} />
            </label>
            <label className="text-xs text-wine/60">
              Máximo de convidados
              <input type="number" className={field} value={f.capacityMax} onChange={(e) => set({ capacityMax: Number(e.target.value) || 0 })} />
            </label>
          </div>
          <label className="mt-3 block text-xs text-wine/60">
            Sobre a empresa (até duas linhas)
            <textarea className={field} rows={2} value={f.about} onChange={(e) => set({ about: e.target.value })} />
          </label>
        </Card>
        <div className="space-y-6">
          <Card>
            <p className="font-display text-2xl text-wine">Primeiro pacote com preço</p>
            <label className="mt-3 block text-xs text-wine/60">
              Nome do pacote
              <input className={cls(errors.pkg && !f.pkgName.trim())} value={f.pkgName} onChange={(e) => set({ pkgName: e.target.value })} />
            </label>
            <div className="mt-3 grid grid-cols-2 gap-2">
              <label className="text-xs text-wine/60">
                Cobrança
                <select className={field} value={f.pkgUnit} onChange={(e) => set({ pkgUnit: e.target.value as PriceUnit })}>
                  <option value="fixo">Pacote fixo</option>
                  <option value="por_pessoa">Por pessoa</option>
                  <option value="por_hora">Por hora</option>
                </select>
              </label>
              <label className="text-xs text-wine/60">
                Preço (R$)
                <input type="number" className={cls(errors.pkg && f.pkgPrice <= 0)} value={f.pkgPrice || ""} onChange={(e) => set({ pkgPrice: Number(e.target.value) || 0 })} />
              </label>
            </div>
            <p className="mt-2 text-xs text-wine/50">Outros pacotes e adicionais podem ser cadastrados depois, no painel.</p>
          </Card>
          <Card>
            <p className="font-display text-2xl text-wine">Portfólio e verificação</p>
            <label className="mt-3 block text-xs text-wine/60">
              Instagram
              <input className={field} placeholder="@seuperfil" value={f.instagram} onChange={(e) => set({ instagram: e.target.value })} />
            </label>
            <p className="mt-1 text-xs text-wine/50">A importação de fotos do Instagram ainda não está disponível.</p>
            <label className="mt-3 block text-xs text-wine/60">
              Três casamentos recentes, com o contato de cada casal, para receber o selo de verificado
              <textarea className={field} rows={3} value={f.refs} onChange={(e) => set({ refs: e.target.value })} />
            </label>
          </Card>
          <button type="button" onClick={save} className={`w-full ${btnGold}`}>
            Criar minha vitrine
          </button>
        </div>
      </div>
    </MarketShell>
  );
}
