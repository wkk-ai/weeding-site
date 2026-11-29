import { contractTotal, paidTotal, type Thread, type ThreadStatus } from "@/lib/marketplace";

const STEPS: { id: ThreadStatus | "pago"; label: string }[] = [
  { id: "pedido", label: "Pedido" },
  { id: "proposta", label: "Proposta" },
  { id: "visita", label: "Visita" },
  { id: "contrato", label: "Contrato" },
  { id: "pago", label: "Pago" },
];

export function stepIndex(t: Thread) {
  if (t.status === "contrato" && contractTotal(t) && paidTotal(t) >= contractTotal(t)) return 4;
  return Math.max(0, STEPS.findIndex((s) => s.id === t.status));
}

export function Steps({ t }: { t: Thread }) {
  const at = stepIndex(t);
  return (
    <ol className="flex gap-1 text-[11px]">
      {STEPS.map((s, i) => (
        <li key={s.id} className={`flex-1 rounded-full px-2 py-1 text-center ${i <= at ? "bg-wine text-white" : "bg-cream text-wine/50"}`}>
          {s.label}
        </li>
      ))}
    </ol>
  );
}
