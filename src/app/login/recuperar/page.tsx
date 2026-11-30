"use client";

import Link from "next/link";
import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { Heart } from "lucide-react";

export default function RecuperarPage() {
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!email.trim()) {
      setError("Escreva o e-mail da conta.");
      return;
    }
    setError("");
    const supabase = createClient();
    const origin = window.location.origin;
    const { error: err } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${origin}/login`,
    });
    if (err) {
      setError("Não foi possível enviar. Confira o e-mail ou tente de novo.");
      return;
    }
    setSent(true);
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-cream px-4">
      <div className="w-full max-w-md rounded-2xl bg-white p-8 shadow-lg">
        <Link href="/" className="mb-8 flex items-center justify-center gap-2 font-display text-xl text-wine">
          <Heart className="h-5 w-5 fill-wine-light text-wine-light" />
          NossoCasamento
        </Link>
        <h1 className="text-center font-display text-3xl text-wine">Esqueci a senha</h1>
        {sent ? (
          <p className="mt-6 text-center text-wine/70">
            Se o e-mail existir, você recebe um link para criar uma senha nova.
          </p>
        ) : (
          <form noValidate onSubmit={submit} className="mt-8 space-y-4">
            <input
              type="email"
              required
              placeholder="Seu e-mail"
              value={email}
              aria-invalid={!email.trim() && Boolean(error)}
              onChange={(e) => {
                setEmail(e.target.value);
                if (error) setError("");
              }}
              className={`w-full rounded-lg border px-4 py-3 ${
                error ? "border-wine ring-2 ring-wine/30" : "border-wine/20"
              }`}
            />
            {error ? (
              <p className="text-sm font-semibold text-wine" role="alert">
                {error}
              </p>
            ) : null}
            <button className="w-full rounded-lg bg-wine py-3 font-semibold text-white">
              Enviar link para nova senha
            </button>
          </form>
        )}
        <p className="mt-6 text-center text-sm">
          <Link href="/login" className="text-wine underline">
            Voltar para o login
          </Link>
        </p>
      </div>
    </div>
  );
}
