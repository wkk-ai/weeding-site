"use client";

import Link from "next/link";
import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Heart } from "lucide-react";
import { authClient } from "@/lib/auth/client";

function NovaSenhaForm() {
  const router = useRouter();
  const token = useSearchParams().get("token") ?? "";
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (password.length < 8) {
      setError("A senha precisa ter pelo menos 8 caracteres.");
      return;
    }
    setLoading(true);
    setError("");
    try {
      await authClient.resetPassword({ newPassword: password, token });
    } catch {
      setError("O link venceu ou já foi usado. Peçam um link novo.");
      setLoading(false);
      return;
    }
    router.push("/login");
  }

  if (!token) {
    return (
      <p className="mt-6 text-center text-wine/70">
        Este link está incompleto. Abram de novo o link do e-mail ou{" "}
        <Link href="/login/recuperar" className="underline">
          peçam um novo
        </Link>
        .
      </p>
    );
  }

  return (
    <form noValidate onSubmit={submit} className="mt-8 space-y-4">
      <input
        type="password"
        required
        placeholder="Senha nova"
        value={password}
        onChange={(e) => {
          setPassword(e.target.value);
          if (error) setError("");
        }}
        className={`w-full rounded-lg border px-4 py-3 ${error ? "border-wine ring-2 ring-wine/30" : "border-wine/20"}`}
      />
      {error ? (
        <p className="text-sm font-semibold text-wine" role="alert">
          {error}
        </p>
      ) : null}
      <button disabled={loading} className="w-full rounded-lg bg-wine py-3 font-semibold text-white disabled:opacity-60">
        {loading ? "Salvando…" : "Salvar senha nova"}
      </button>
    </form>
  );
}

export default function NovaSenhaPage() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-cream px-4">
      <div className="w-full max-w-md rounded-2xl bg-white p-8 shadow-lg">
        <Link href="/" className="mb-8 flex items-center justify-center gap-2 font-display text-xl text-wine">
          <Heart className="h-5 w-5 fill-wine-light text-wine-light" />
          NossoCasamento
        </Link>
        <h1 className="text-center font-display text-3xl text-wine">Criar senha nova</h1>
        <Suspense>
          <NovaSenhaForm />
        </Suspense>
      </div>
    </div>
  );
}
