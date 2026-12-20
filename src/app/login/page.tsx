"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState, Suspense } from "react";
import { authClient } from "@/lib/auth/client";
import { Heart } from "lucide-react";

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const wanted = searchParams.get("redirect") ?? "";
  // Só volta para páginas deste site.
  const redirect = wanted.startsWith("/") && !wanted.startsWith("//") ? wanted : "/app";
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!email.trim() || !password.trim()) {
      setError("Preencham o e-mail e a senha.");
      return;
    }
    setLoading(true);
    setError("");

    try {
      await authClient.signIn.email({ email, password });
    } catch {
      setError("O e-mail ou a senha não conferem. Confiram e tentem de novo.");
      setLoading(false);
      return;
    }

    router.push(redirect);
    router.refresh();
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-cream px-4">
      <div className="w-full max-w-md rounded-2xl bg-white p-8 shadow-lg">
        <Link href="/" className="mb-8 flex items-center justify-center gap-2 font-display text-xl text-wine">
          <Heart className="h-5 w-5 fill-wine-light text-wine-light" />
          NossoCasamento
        </Link>
        <h1 className="text-center font-display text-3xl text-wine">Entrar</h1>
        <form noValidate onSubmit={handleSubmit} className="mt-8 space-y-4">
          <div>
            <label className="block text-sm font-medium text-wine/80">E-mail</label>
            <input
              type="email"
              required
              value={email}
              aria-invalid={!email.trim() && Boolean(error)}
              onChange={(e) => {
                setEmail(e.target.value);
                if (error) setError("");
              }}
              className={`mt-1 w-full rounded-lg border px-4 py-3 focus:border-wine focus:outline-none focus:ring-1 focus:ring-wine ${
                !email.trim() && error ? "border-wine ring-2 ring-wine/30" : "border-wine/20"
              }`}
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-wine/80">Senha</label>
            <input
              type="password"
              required
              value={password}
              aria-invalid={!password.trim() && Boolean(error)}
              onChange={(e) => {
                setPassword(e.target.value);
                if (error) setError("");
              }}
              className={`mt-1 w-full rounded-lg border px-4 py-3 focus:border-wine focus:outline-none focus:ring-1 focus:ring-wine ${
                !password.trim() && error ? "border-wine ring-2 ring-wine/30" : "border-wine/20"
              }`}
            />
          </div>
          {error ? (
            <p className="text-sm font-semibold text-wine" role="alert">
              {error}
            </p>
          ) : null}
          <p className="text-right text-sm">
            <Link href="/login/recuperar" className="text-wine/70 underline">
              Esqueci a senha
            </Link>
          </p>
          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-lg bg-wine py-3 font-semibold text-white hover:bg-wine-light disabled:opacity-50"
          >
            {loading ? "Entrando…" : "Entrar"}
          </button>
        </form>
        <p className="mt-6 text-center text-sm text-wine/70">
          Não tem conta?{" "}
          <Link href="/signup" className="font-semibold text-wine hover:underline">
            Criar site grátis
          </Link>
        </p>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense>
      <LoginForm />
    </Suspense>
  );
}
