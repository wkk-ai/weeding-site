import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Painel da assessoria",
  description: "Tarefas, fornecedores e roteiro de cada casal atendido pela assessoria.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
