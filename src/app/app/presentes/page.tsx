"use client";

import { useEffect, useState } from "react";
import { addGift as addGiftAction, listGifts, removeGift as removeGiftAction } from "@/app/app/actions";
import { formatCurrency } from "@/lib/utils";
import { Plus, Trash2 } from "lucide-react";
import { uploadWeddingPhoto } from "@/lib/upload";
import type { Gift } from "@/lib/types";

export default function GiftsManagePage() {
  const [gifts, setGifts] = useState<Gift[]>([]);
  const [title, setTitle] = useState("");
  const [price, setPrice] = useState("");
  const [description, setDescription] = useState("");
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadGifts();
  }, []);

  async function loadGifts() {
    setGifts(await listGifts());
    setLoading(false);
  }

  async function addGift(e: React.FormEvent) {
    e.preventDefault();
    const priceCents = Math.round(parseFloat(price.replace(",", ".")) * 100);
    if (!priceCents || priceCents <= 0) return;

    let photo_url: string | null = null;
    if (photoFile) {
      try {
        photo_url = await uploadWeddingPhoto(photoFile);
      } catch {
        /* keep going without photo */
      }
    }

    await addGiftAction({
      title,
      description: description || null,
      priceCents,
      photoUrl: photo_url,
    });

    setTitle("");
    setPrice("");
    setDescription("");
    setPhotoFile(null);
    loadGifts();
  }

  async function removeGift(id: string) {
    await removeGiftAction(id);
    loadGifts();
  }

  return (
    <div className="mx-auto max-w-4xl">
      <h1 className="font-display text-3xl text-wine">Lista de presentes</h1>
      <p className="mt-1 text-wine/70">Cadastrem os presentes. O convidado paga pelo PIX e o valor cai na conta de vocês.</p>

      <form onSubmit={addGift} className="mt-8 rounded-xl border border-wine/12 bg-white p-6">
        <h2 className="font-semibold text-wine">Novo presente</h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <input
            required
            placeholder="Nome do presente"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="rounded-lg border border-wine/20 px-4 py-3"
          />
          <input
            required
            placeholder="Valor (R$)"
            value={price}
            onChange={(e) => setPrice(e.target.value)}
            className="rounded-lg border border-wine/20 px-4 py-3"
          />
          <input
            placeholder="Descrição (opcional)"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="rounded-lg border border-wine/20 px-4 py-3 sm:col-span-2"
          />
          <input
            type="file"
            accept="image/*"
            onChange={(e) => setPhotoFile(e.target.files?.[0] ?? null)}
            className="sm:col-span-2 text-sm"
          />
        </div>
        <button
          type="submit"
          className="mt-4 flex items-center gap-2 rounded-lg bg-wine px-5 py-2.5 text-sm font-semibold text-white"
        >
          <Plus className="h-4 w-4" />
          Adicionar
        </button>
      </form>

      <div className="mt-8 space-y-3">
        {loading ? (
          <p className="text-wine/60">Carregando…</p>
        ) : gifts.length === 0 ? (
          <p className="text-wine/60">Nenhum presente cadastrado ainda. Comecem pela lua de mel ou por um item da casa.</p>
        ) : (
          gifts.map((g) => (
            <div
              key={g.id}
              className="flex items-center justify-between rounded-xl bg-white p-4 shadow-sm"
            >
              <div className="flex items-center gap-3">
                {g.photo_url && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={g.photo_url} alt="" className="h-12 w-12 rounded object-cover" />
                )}
                <div>
                  <p className="font-semibold text-wine">{g.title}</p>
                  <p className="text-sm text-wine/60">
                    {formatCurrency(g.funded_cents)} recebidos de {formatCurrency(g.price_cents)}
                  </p>
                </div>
              </div>
              <button
                onClick={() => removeGift(g.id)}
                className="text-red-500 hover:text-red-700"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
