"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { authClient } from "@/lib/auth/client";
import { isAuthError } from "@neon/auth/next";
import { shrinkImage } from "@/lib/image";
import { Heart } from "lucide-react";
import { slugify, defaultSiteContent, TEMPLATES } from "@/lib/utils";
import { loadDraft, clearDraft } from "@/lib/criar-draft";
import type { TemplateId } from "@/lib/constants";

export default function SignupPage() {
  const router = useRouter();
  const [step, setStep] = useState(1);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [partner1, setPartner1] = useState("");
  const [partner2, setPartner2] = useState("");
  const [weddingDate, setWeddingDate] = useState("");
  const [slug, setSlug] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [templateId, setTemplateId] = useState<TemplateId>("classic");
  const [coverFile, setCoverFile] = useState<File | null>(null);
  const [coverError, setCoverError] = useState("");
  const [heroSubtitle, setHeroSubtitle] = useState(
    "Estamos muito felizes em compartilhar este momento com vocês",
  );

  useEffect(() => {
    const d = loadDraft();
    if (!d.couple.partner1 && !d.couple.partner2) return;
    setPartner1(d.couple.partner1);
    setPartner2(d.couple.partner2);
    setWeddingDate(d.couple.weddingDate);
    setSlug(d.couple.slug || slugify(`${d.couple.partner1}-${d.couple.partner2}`));
    setTemplateId(d.site.templateId);
    if (d.content.heroSubtitle) setHeroSubtitle(d.content.heroSubtitle);
  }, []);

  function handleNamesChange(p1: string, p2: string) {
    setPartner1(p1);
    setPartner2(p2);
    if (error) setError("");
    if (!slug || slug === slugify(`${partner1}-${partner2}`)) {
      setSlug(slugify(`${p1}-${p2}`));
    }
  }

  function goAccount() {
    if (!partner1.trim() || !partner2.trim()) {
      setError("Escrevam os dois nomes para continuar.");
      return;
    }
    if (!weddingDate) {
      setError("Escolham a data do casamento para continuar.");
      return;
    }
    setError("");
    setStep(2);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!partner1.trim() || !partner2.trim()) {
      setError("Escrevam os dois nomes para continuar.");
      setStep(1);
      return;
    }
    if (!weddingDate) {
      setError("Escolham a data do casamento para continuar.");
      setStep(1);
      return;
    }
    if (!slug.trim()) {
      setError("Escolham o endereço do site para continuar.");
      return;
    }
    if (!email.trim() || !password.trim()) {
      setError("Preencham o e-mail e a senha.");
      return;
    }
    if (password.length < 8) {
      setError("A senha precisa ter pelo menos 8 caracteres.");
      return;
    }
    setLoading(true);
    setError("");

    // 1. O endereço do site ainda está livre?
    const check = await fetch(`/api/tenant/slug?slug=${encodeURIComponent(slug)}`).catch(() => null);
    const checkData = check?.ok ? await check.json() : null;
    if (!checkData) {
      setError("Não foi possível criar o site agora. Tentem de novo em alguns minutos.");
      setLoading(false);
      return;
    }
    if (!checkData.available) {
      setError("Este endereço já está em uso. Escolham outro.");
      setLoading(false);
      return;
    }

    // 2. Cria a conta (ou usa a que já está logada).
    const session = await authClient.getSession().catch(() => null);
    if (!session?.data?.user) {
      try {
        await authClient.signUp.email({
          email,
          password,
          name: `${partner1.trim()} e ${partner2.trim()}`,
        });
      } catch (err) {
        const code = isAuthError(err) ? err.code : "";
        setError(
          code === "user_already_exists" || code === "email_exists"
            ? "Este e-mail já tem conta. Entrem pelo login."
            : "Não foi possível criar a conta. Confiram o e-mail e tentem de novo.",
        );
        setLoading(false);
        return;
      }
    }

    // 3. Cria o site do casal com o rascunho e a foto de capa.
    const draft = loadDraft();
    const content = {
      ...defaultSiteContent(),
      ...draft.content,
      heroSubtitle,
      gallery: draft.content.gallery?.filter((p) => p.url.startsWith("http")) ?? [],
    };
    if (content.coverPhotoUrl?.startsWith("data:")) content.coverPhotoUrl = "";
    if (content.ceremony) content.ceremony.date = weddingDate;
    if (content.reception) content.reception.date = weddingDate;
    const tpl = TEMPLATES.find((t) => t.id === templateId) ?? TEMPLATES[0];

    const form = new FormData();
    form.append(
      "data",
      JSON.stringify({
        slug,
        partner1_name: partner1.trim(),
        partner2_name: partner2.trim(),
        wedding_date: weddingDate,
        template_id: templateId,
        theme_color: draft.site.themeColor || tpl.defaultColor,
        content,
      }),
    );
    if (coverFile) form.append("cover", await shrinkImage(coverFile));
    const created = await fetch("/api/tenant/create", { method: "POST", body: form }).catch(() => null);
    if (!created?.ok) {
      const body = await created?.json().catch(() => null);
      setError(body?.error ?? "Não foi possível criar o site. Tentem de novo em alguns minutos.");
      setLoading(false);
      return;
    }
    clearDraft();
    const result = (await created.json().catch(() => null)) as { coverFailed?: boolean } | null;

    router.push(result?.coverFailed ? "/app?capa=falhou" : "/app");
    router.refresh();
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-cream px-4 py-12">
      <div className="w-full max-w-md rounded-2xl bg-white p-8 shadow-lg">
        <Link href="/" className="mb-8 flex items-center justify-center gap-2 font-display text-xl text-wine">
          <Heart className="h-5 w-5 fill-wine-light text-wine-light" />
          NossoCasamento
        </Link>
        <h1 className="text-center font-display text-2xl text-wine">
          Criar seu site
        </h1>
        <p className="mt-2 text-center text-sm text-wine/70">
          É grátis para começar.
        </p>

        <form noValidate onSubmit={handleSubmit} className="mt-8 space-y-4">
          {step === 1 && (
            <>
              <div>
                <label className="block text-sm font-medium text-wine/80">Primeiro nome</label>
                <input
                  required
                  value={partner1}
                  aria-invalid={!partner1.trim() && error.includes("nomes")}
                  onChange={(e) => handleNamesChange(e.target.value, partner2)}
                  className={`mt-1 w-full rounded-lg border px-4 py-3 focus:border-wine focus:outline-none ${
                    !partner1.trim() && error.includes("nomes") ? "border-wine ring-2 ring-wine/30" : "border-wine/20"
                  }`}
                  placeholder="Maria"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-wine/80">Segundo nome</label>
                <input
                  required
                  value={partner2}
                  aria-invalid={!partner2.trim() && error.includes("nomes")}
                  onChange={(e) => handleNamesChange(partner1, e.target.value)}
                  className={`mt-1 w-full rounded-lg border px-4 py-3 focus:border-wine focus:outline-none ${
                    !partner2.trim() && error.includes("nomes") ? "border-wine ring-2 ring-wine/30" : "border-wine/20"
                  }`}
                  placeholder="João"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-wine/80">Data do casamento</label>
                <input
                  type="date"
                  required
                  value={weddingDate}
                  aria-invalid={!weddingDate && error.includes("data")}
                  onChange={(e) => {
                    setWeddingDate(e.target.value);
                    if (error) setError("");
                  }}
                  className={`mt-1 w-full rounded-lg border px-4 py-3 focus:border-wine focus:outline-none ${
                    !weddingDate && error.includes("data") ? "border-wine ring-2 ring-wine/30" : "border-wine/20"
                  }`}
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-wine/80">Uma frase do convite</label>
                <input
                  value={heroSubtitle}
                  onChange={(e) => setHeroSubtitle(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-wine/20 px-4 py-3"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-wine/80">Foto de capa</label>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/gif"
                  onChange={(e) => {
                    const f = e.target.files?.[0] ?? null;
                    // Foto do iPhone (HEIC) não abre no navegador nem no site: avisa já aqui.
                    if (f && !["image/jpeg", "image/png", "image/webp", "image/gif"].includes(f.type)) {
                      setCoverError("Este formato de foto não funciona (fotos HEIC do iPhone, por exemplo). Escolham uma JPG ou PNG.");
                      setCoverFile(null);
                      e.target.value = "";
                      return;
                    }
                    setCoverError("");
                    setCoverFile(f);
                  }}
                  className="mt-1 w-full text-sm"
                />
                {coverError ? <p className="mt-1 text-sm text-red-700">{coverError}</p> : null}
              </div>
              <div>
                <label className="block text-sm font-medium text-wine/80">Modelo do site</label>
                <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {TEMPLATES.map((t) => (
                    <button
                      type="button"
                      key={t.id}
                      onClick={() => setTemplateId(t.id)}
                      className={`rounded-lg border p-2 text-xs ${
                        templateId === t.id ? "border-wine bg-rose/10" : "border-wine/10"
                      }`}
                    >
                      {t.name}
                    </button>
                  ))}
                </div>
              </div>
              {error && step === 1 ? (
                <p className="text-sm font-semibold text-wine" role="alert">
                  {error}
                </p>
              ) : null}
              <button
                type="button"
                onClick={goAccount}
                className="w-full rounded-lg bg-wine py-3 font-semibold text-white hover:bg-wine-light"
              >
                Continuar
              </button>
            </>
          )}

          {step === 2 && (
            <>
              <div>
                <label className="block text-sm font-medium text-wine/80">Endereço do site</label>
                <div className="mt-1 flex items-center rounded-lg border border-wine/20">
                  <input
                    required
                    value={slug}
                    onChange={(e) => setSlug(slugify(e.target.value))}
                    className="flex-1 px-4 py-3 focus:outline-none"
                    placeholder="maria-e-joao"
                  />
                  <span className="pr-4 text-sm text-wine/50">.nossocasamento.com.br</span>
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-wine/80">E-mail</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-wine/20 px-4 py-3 focus:border-wine focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-wine/80">Senha</label>
                <input
                  type="password"
                  required
                  minLength={8}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-wine/20 px-4 py-3 focus:border-wine focus:outline-none"
                />
              </div>
              {error && step === 2 ? (
                <p className="text-sm font-semibold text-wine" role="alert">
                  {error}
                </p>
              ) : null}
              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="flex-1 rounded-lg border border-wine/20 py-3 font-semibold text-wine"
                >
                  Voltar
                </button>
                <button
                  type="submit"
                  disabled={loading}
                  className="flex-1 rounded-lg bg-wine py-3 font-semibold text-white hover:bg-wine-light disabled:opacity-50"
                >
                  {loading ? "Criando o site…" : "Criar site"}
                </button>
              </div>
            </>
          )}
        </form>

        <p className="mt-6 text-center text-sm text-wine/70">
          Já tem conta?{" "}
          <Link href="/login" className="font-semibold text-wine hover:underline">
            Entrar
          </Link>
        </p>
      </div>
    </div>
  );
}
