"use client";

import { useState } from "react";
import { newGuest, seats, type PlanGuest } from "@/lib/planning";

const STATUS: { id: PlanGuest["status"]; label: string }[] = [
  { id: "pending", label: "Sem resposta" },
  { id: "confirmed", label: "Confirmou" },
  { id: "declined", label: "Não vem" },
];

const input = "mt-1 w-full rounded-lg border border-wine/20 bg-white px-3 py-2 text-wine";

/** Lista de convidados do casal: adicionar, abrir um nome para editar e remover. */
export function GuestList({
  guests,
  onChange,
  flash,
}: {
  guests: PlanGuest[];
  onChange: (guests: PlanGuest[]) => void;
  flash: (m: string) => void;
}) {
  const [name, setName] = useState("");
  const [open, setOpen] = useState("");

  const add = (e: React.FormEvent) => {
    e.preventDefault();
    const who = name.trim();
    if (!who) return;
    if (guests.some((g) => g.name.toLowerCase() === who.toLowerCase())) return flash(`${who} já está na lista.`);
    onChange([newGuest(who), ...guests]);
    setName("");
  };
  const edit = (id: string, fields: Partial<PlanGuest>) => onChange(guests.map((g) => (g.id === id ? { ...g, ...fields } : g)));

  return (
    <>
      <form onSubmit={add} className="mt-4 flex gap-2">
        <input
          className="min-w-0 flex-1 rounded-lg border border-wine/20 bg-white px-4 py-2.5"
          aria-label="Nome do convidado"
          placeholder="Nome do convidado"
          maxLength={120}
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        <button type="submit" className="rounded-lg bg-wine px-5 py-2.5 text-sm font-semibold text-white">
          Adicionar
        </button>
      </form>
      {guests.length ? null : <p className="mt-4 text-sm text-wine/60">Ninguém na lista ainda. Comecem pela família.</p>}
      <ul className="mt-4">
        {guests.map((g) => (
          <li key={g.id} className="border-b border-wine/10 py-3">
            <div className="flex items-center justify-between gap-3">
              <button
                type="button"
                aria-expanded={open === g.id}
                onClick={() => setOpen(open === g.id ? "" : g.id)}
                className="min-w-0 flex-1 text-left"
              >
                <span className="block truncate text-wine underline decoration-wine/25 underline-offset-4">{g.name}</span>
                <span className="text-xs text-wine/60">
                  {[
                    seats(g) > 1 ? `${seats(g)} pessoas` : "",
                    g.table ? `mesa ${g.table}` : "",
                    g.meal,
                  ]
                    .filter(Boolean)
                    .join(", ")}
                </span>
              </button>
              <select
                aria-label={`Presença de ${g.name}`}
                value={g.status}
                onChange={(e) => edit(g.id, { status: e.target.value as PlanGuest["status"] })}
                className={`shrink-0 rounded-lg border px-2 py-1.5 text-sm ${
                  g.status === "confirmed" ? "border-sage/40 bg-sage/10 text-sage" : "border-wine/20 bg-white text-wine"
                }`}
              >
                {STATUS.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.label}
                  </option>
                ))}
              </select>
            </div>
            {open === g.id ? (
              <GuestDetails
                guest={g}
                onSave={(fields) => edit(g.id, fields)}
                onRemove={() => {
                  onChange(guests.filter((x) => x.id !== g.id));
                  flash(`${g.name} saiu da lista.`);
                }}
              />
            ) : null}
          </li>
        ))}
      </ul>
    </>
  );
}

/** Cada campo salva ao sair dele. */
function GuestDetails({
  guest: g,
  onSave,
  onRemove,
}: {
  guest: PlanGuest;
  onSave: (fields: Partial<PlanGuest>) => void;
  onRemove: () => void;
}) {
  const [sure, setSure] = useState(false);
  const text = (label: string, key: "meal" | "plusOne" | "address", max: number) => (
    <label className="block text-sm text-wine/70">
      {label}
      <input
        className={input}
        maxLength={max}
        defaultValue={g[key]}
        onBlur={(e) => {
          const value = e.target.value.trim();
          if (value !== g[key]) onSave({ [key]: value });
        }}
      />
    </label>
  );
  return (
    <div className="mt-3 rounded-xl border border-wine/12 bg-white p-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block text-sm text-wine/70">
          Nome
          <input
            className={input}
            maxLength={120}
            defaultValue={g.name}
            onBlur={(e) => {
              const value = e.target.value.trim();
              if (!value) e.target.value = g.name;
              else if (value !== g.name) onSave({ name: value });
            }}
          />
        </label>
        <div className="grid grid-cols-2 gap-3">
          <label className="block text-sm text-wine/70">
            Adultos
            <input
              type="number"
              min={1}
              max={50}
              className={input}
              defaultValue={g.partySize}
              onBlur={(e) => {
                const n = Math.min(50, Math.max(1, Math.round(Number(e.target.value)) || 1));
                e.target.value = String(n);
                if (n !== g.partySize) onSave({ partySize: n });
              }}
            />
          </label>
          <label className="block text-sm text-wine/70">
            Mesa
            <input
              type="number"
              min={1}
              max={500}
              className={input}
              defaultValue={g.table ?? ""}
              onBlur={(e) => {
                const n = e.target.value ? Math.min(500, Math.max(1, Math.round(Number(e.target.value)) || 1)) : null;
                e.target.value = n == null ? "" : String(n);
                if (n !== g.table) onSave({ table: n });
              }}
            />
          </label>
        </div>
        {text("Acompanhante", "plusOne", 200)}
        {text("Restrição alimentar", "meal", 300)}
        <div className="sm:col-span-2">{text("Endereço para o convite", "address", 400)}</div>
      </div>
      <button
        type="button"
        onClick={() => (sure ? onRemove() : setSure(true))}
        className="mt-4 text-sm font-semibold text-accent-ink underline"
      >
        {sure ? "Tocar de novo para remover" : "Remover da lista"}
      </button>
    </div>
  );
}
