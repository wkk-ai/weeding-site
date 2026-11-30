import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Dia do casamento",
  description: "Horários, fornecedores e chegada dos convidados.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
