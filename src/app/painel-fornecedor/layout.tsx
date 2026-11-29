import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Painel do fornecedor",
  description: "Pedidos, agenda, pacotes, contratos e recebimentos.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
