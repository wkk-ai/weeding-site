import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Fornecedores com preço",
  description: "Espaço, buffet, foto e decoração com o valor calculado para o número de convidados.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
