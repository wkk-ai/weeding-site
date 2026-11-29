import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Em breve",
  description: "Antecipação, crédito, seguro, lua de mel e novas cidades.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
