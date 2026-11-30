import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Planejar o casamento",
  description: "Próximos passos, convidados, orçamento, mesas e espaço para a assessoria, no celular ou no computador.",
};

export default function PlanejarLayout({ children }: { children: React.ReactNode }) {
  return children;
}
