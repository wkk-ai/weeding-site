import Link from "next/link";
import { asset } from "@/lib/assets";
import { THEMES, demoPath } from "@/lib/wedding-theme";

export default function DemoModelosPage() {
  return (
    <main className="min-h-dvh bg-white px-4 py-12">
      <div className="mx-auto max-w-6xl">
        <h1 className="font-display text-4xl text-wine sm:text-5xl">Modelos de site</h1>
        <p className="mt-4 max-w-xl text-wine/70">
          São doze. Abram no celular e no computador para ver como ficam. Em todos, a confirmação de presença e a lista de presentes funcionam igual.
        </p>
        <div className="mt-10 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
          {THEMES.map((t) => (
            <Link key={t.id} href={demoPath(t.id)} className="group overflow-hidden rounded-lg border border-wine/12 bg-white">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={asset(t.preview)}
                alt={t.name}
                className="aspect-[4/5] w-full object-cover transition duration-500 group-hover:scale-[1.03]"
              />
              <span className="block p-3">
                <span className="font-display text-lg text-wine sm:text-xl">{t.name}</span>
                <span className="mt-1 block text-xs text-wine/60">{t.description}</span>
              </span>
            </Link>
          ))}
        </div>
      </div>
    </main>
  );
}
