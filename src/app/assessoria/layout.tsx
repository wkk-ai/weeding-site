import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Painel da assessoria",
  description: "Todos os casamentos da carteira num painel.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
