"use client";

import { useSearchParams, useRouter } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { PLANS, type PlanId } from "@/lib/constants";
import { PixQr } from "@/components/wedding/pix-qr";
import { DEMO_PIX_CODE } from "@/lib/demo-data";
import { confirmDemoPlan, createPlanPayment } from "@/app/app/actions";

function CheckoutInner() {
  const params = useSearchParams();
  const router = useRouter();
  const planId = (params.get("plan") ?? "essential") as PlanId;
  const plan = PLANS[planId] ?? PLANS.essential;
  const [paid, setPaid] = useState(false);
  const [pix, setPix] = useState<{ demo: boolean; code: string } | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (plan.price === 0) {
      router.replace("/app/planos");
      return;
    }
    createPlanPayment(plan.id)
      .then((r) => setPix(r.demo ? { demo: true, code: DEMO_PIX_CODE } : { demo: false, code: r.pixCode }))
      .catch(() => setError("Não foi possível gerar o PIX agora. Tentem de novo em alguns minutos."));
  }, [plan.id, plan.price, router]);

  async function confirmDemo() {
    await confirmDemoPlan(plan.id);
    setPaid(true);
    setTimeout(() => router.push("/app/planos"), 1200);
  }

  if (plan.price === 0) {
    return <p className="text-wine/60">O plano grátis não tem pagamento.</p>;
  }

  return (
    <div className="mx-auto max-w-md">
      <h1 className="font-display text-3xl text-wine">Pagar plano {plan.name}</h1>
      <p className="mt-2 text-wine/70">
        Pagamento único de R${plan.price}.{" "}
        {pix?.demo
          ? "O pagamento ainda não está ligado, então este PIX é de demonstração e o plano só muda quando vocês confirmarem abaixo."
          : "Paguem o PIX abaixo. O plano muda sozinho assim que o pagamento cair, em geral em poucos segundos."}
      </p>
      {error ? (
        <p className="mt-6 text-sm font-semibold text-wine" role="alert">{error}</p>
      ) : paid ? (
        <p className="mt-6 text-sage">Plano atualizado.</p>
      ) : !pix ? (
        <p className="mt-6 text-wine/60">Gerando o PIX…</p>
      ) : (
        <div className="mt-6">
          <PixQr code={pix.code} />
          {pix.demo ? (
            <button
              onClick={confirmDemo}
              className="mt-4 w-full rounded-lg border border-wine/20 py-3 text-sm font-semibold text-wine"
            >
              Confirmar pagamento (demonstração)
            </button>
          ) : (
            <button
              onClick={() => router.push("/app/planos")}
              className="mt-4 w-full rounded-lg border border-wine/20 py-3 text-sm font-semibold text-wine"
            >
              Já paguei
            </button>
          )}
        </div>
      )}
    </div>
  );
}

export default function CheckoutPage() {
  return (
    <Suspense>
      <CheckoutInner />
    </Suspense>
  );
}
