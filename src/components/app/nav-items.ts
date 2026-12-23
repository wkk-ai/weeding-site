import {
  LayoutDashboard,
  Edit3,
  Users,
  Gift,
  Wallet,
  Globe,
  CreditCard,
  Archive,
} from "lucide-react";

// Fica fora do arquivo "use client" para o menu lateral (servidor) conseguir ler a lista.
export const mainNav = [
  { href: "/app", icon: LayoutDashboard, label: "Hoje" },
  { href: "/app/editor", icon: Edit3, label: "Site" },
  { href: "/app/convidados", icon: Users, label: "Convidados" },
  { href: "/app/presentes", icon: Gift, label: "Presentes" },
  { href: "/planejar?porta=hoje", icon: Wallet, label: "Mais" },
];

export const fullNav = [
  ...mainNav,
  { href: "/app/financeiro", icon: Wallet, label: "Conta" },
  { href: "/app/dominio", icon: Globe, label: "Domínio" },
  { href: "/app/planos", icon: CreditCard, label: "Planos" },
  { href: "/app/arquivo", icon: Archive, label: "Arquivo" },
];
