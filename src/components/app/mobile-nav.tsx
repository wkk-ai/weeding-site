"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { mainNav as nav } from "@/components/app/nav-items";

export function MobileNav() {
  const path = usePathname();
  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 flex border-t border-wine/10 bg-white md:hidden">
      {nav.map(({ href, icon: Icon, label }) => (
        <Link
          key={href}
          href={href}
          className={`flex flex-1 flex-col items-center py-2 text-[10px] ${
            path === href.split("?")[0] ? "text-wine" : "text-wine/50"
          }`}
        >
          <Icon className="h-5 w-5" />
          {label}
        </Link>
      ))}
    </nav>
  );
}
