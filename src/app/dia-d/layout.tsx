import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Dia D",
  description: "Cronograma, equipe e check-in dos convidados.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
