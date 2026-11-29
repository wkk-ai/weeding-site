import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Contratos",
  description: "Pedidos, propostas, contratos e parcelas com cada fornecedor.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
