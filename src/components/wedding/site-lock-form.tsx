"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

/** Tela de senha do site do casal. A senha vai para o servidor conferir; o navegador nunca a recebe. */
export function SiteLockForm({ slug }: { slug: string }) {
  const router = useRouter();
  const [value, setValue] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  return (
    <div className="flex min-h-screen items-center justify-center bg-cream px-4">
      <form
        className="w-full max-w-sm rounded-2xl bg-white p-8 text-center shadow-lg"
        onSubmit={async (e) => {
          e.preventDefault();
          if (!value.trim()) return setError("Escreve a senha.");
          setBusy(true);
          const res = await fetch("/api/site-unlock", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ slug, password: value }),
          }).catch(() => null);
          setBusy(false);
          if (res?.ok) return router.refresh();
          setError(res?.status === 401 ? "Senha incorreta" : "Não deu certo. Tenta de novo.");
        }}
      >
        <h1 className="font-serif text-2xl font-bold text-wine">Site protegido</h1>
        <p className="mt-2 text-sm text-wine/70">Este casamento é só para convidados. Digite a senha do convite.</p>
        <input
          type="password"
          value={value}
          aria-invalid={Boolean(error)}
          onChange={(e) => {
            setValue(e.target.value);
            if (error) setError("");
          }}
          className={`mt-6 w-full rounded-lg border px-4 py-3 ${error ? "border-wine ring-2 ring-wine/30" : "border-wine/20"}`}
          placeholder="Senha"
        />
        {error ? (
          <p className="mt-2 text-sm font-semibold text-wine" role="alert">
            {error}
          </p>
        ) : null}
        <button type="submit" disabled={busy} className="mt-4 w-full rounded-full bg-wine py-3 font-semibold text-white">
          {busy ? "Conferindo…" : "Entrar"}
        </button>
      </form>
    </div>
  );
}
