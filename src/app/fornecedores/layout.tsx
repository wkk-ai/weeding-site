import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Fornecedores com preço",
  description: "Espaço, buffet, foto, decoração e mais, com o preço já calculado para os seus convidados.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
