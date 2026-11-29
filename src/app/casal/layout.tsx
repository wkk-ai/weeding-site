import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Meu casamento",
  description: "O que falta contratar, pagar e responder.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
