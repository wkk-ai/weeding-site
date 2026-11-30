import Link from "next/link";
import { SiteHeader, PricingCards } from "@/components/marketing/site-header";
import { HeroStart } from "@/components/marketing/hero-start";
import { asset } from "@/lib/assets";
import { CONTACT_WHATSAPP, CONTACT_EMAIL, INSTAGRAM_URL } from "@/lib/constants";
import { THEMES, demoPath } from "@/lib/wedding-theme";

const parts = [
  {
    title: "O site para os convidados",
    text: "Foto de vocês, data, local com mapa, confirmação de presença e lista de presentes por PIX. O convidado abre pelo link do WhatsApp, sem baixar nada.",
    href: "/demo",
    link: "Ver um site de exemplo",
  },
  {
    title: "O plano do casamento",
    text: "A partir da data, o plano mostra o próximo passo, quem ainda não respondeu e quanto do orçamento já foi usado. Toda semana ele monta a mensagem com as tarefas para vocês mandarem no WhatsApp.",
    href: "/planejar",
    link: "Abrir o plano",
  },
  {
    title: "Fornecedores com preço",
    text: "Espaço, buffet, foto e decoração com o valor já calculado para o número de convidados. Proposta, contrato e parcelas ficam guardados no mesmo lugar. Em teste em São Paulo.",
    href: "/fornecedores",
    link: "Ver fornecedores",
  },
  {
    title: "Espaço para a assessoria",
    text: "Se vocês tiverem assessora, ela acompanha a lista de convidados, as tarefas e o roteiro do dia. Os valores e a chave PIX continuam só com vocês.",
    href: "/assessoria",
    link: "Ver o painel da assessoria",
  },
];

export default function HomePage() {
  return (
    <>
      <SiteHeader />
      <main>
        <section className="relative min-h-[92svh] overflow-hidden text-white">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={asset("/photos/ensaio.jpg")}
            alt="Casal abraçado durante o ensaio de fotos"
            className="absolute inset-0 h-full w-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/45 to-black/25 sm:from-black/80 sm:via-black/35 sm:to-black/20" />
          <div className="absolute inset-0 bg-gradient-to-r from-black/55 via-black/20 to-transparent" />
          <div className="relative z-10 mx-auto flex min-h-[92svh] max-w-6xl flex-col justify-end px-4 pb-14 sm:pb-20">
            <h1 className="max-w-3xl font-display text-[2.6rem] leading-[1.05] sm:text-6xl md:text-7xl">
              Do noivado à festa, o casamento inteiro num lugar só.
            </h1>
            <p className="mt-5 max-w-xl text-lg text-white/90">
              Um site para os convidados confirmarem presença e darem presente pelo PIX. Por trás dele, um plano que mostra o que falta contratar e pagar até o dia.
            </p>
            <HeroStart />
          </div>
        </section>

        <section className="grid grid-cols-3" aria-label="Fotos de casamento">
          {[
            ["/photos/altar.jpg", "Altar decorado com flores"],
            ["/photos/noiva.jpg", "Noiva se arrumando"],
            ["/photos/festa.jpg", "Convidados na festa"],
          ].map(([src, alt]) => (
            // eslint-disable-next-line @next/next/no-img-element
            <img key={src} src={asset(src)} alt={alt} className="aspect-[3/4] h-full w-full object-cover sm:aspect-[4/5]" />
          ))}
        </section>

        <section id="como-funciona" className="px-4 py-20 sm:py-28">
          <div className="mx-auto grid max-w-6xl grid-cols-1 gap-12 lg:grid-cols-[0.9fr_1.1fr]">
            <div>
              <h2 className="font-display text-4xl leading-tight text-wine sm:text-5xl">
                O que o casamento pede, na ordem em que pede.
              </h2>
              <p className="mt-5 max-w-md text-lg text-wine/75">
                Vocês começam pelo site, que fica pronto no mesmo dia. O resto entra quando fizer falta.
              </p>
            </div>
            <div className="divide-y divide-wine/15 border-y border-wine/15">
              {parts.map((p) => (
                <div key={p.title} className="py-7">
                  <h3 className="font-display text-2xl text-wine">{p.title}</h3>
                  <p className="mt-2 max-w-xl text-wine/75">{p.text}</p>
                  <Link href={p.href} className="mt-3 inline-block font-semibold text-wine-light underline underline-offset-4">
                    {p.link}
                  </Link>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="bg-cream px-4 py-20 sm:py-24">
          <div className="mx-auto max-w-6xl">
            <h2 className="font-display text-4xl text-wine sm:text-5xl">Doze modelos de site</h2>
            <p className="mt-4 max-w-xl text-lg text-wine/75">
              Todos funcionam no celular e no computador. Dá para trocar de modelo quando quiserem, sem perder o que já foi escrito.
            </p>
            <div className="mt-10 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
              {THEMES.map((t) => (
                <Link key={t.id} href={demoPath(t.id)} className="group overflow-hidden rounded-lg bg-white">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={asset(t.preview)}
                    alt={`Modelo ${t.name}`}
                    className="aspect-[4/5] w-full object-cover transition duration-500 group-hover:scale-[1.03]"
                  />
                  <p className="px-3 py-3 font-display text-lg text-wine sm:px-4">{t.name}</p>
                </Link>
              ))}
            </div>
            <div className="mt-8 flex flex-wrap gap-x-6 gap-y-3 text-sm font-semibold text-wine-light">
              <Link href="/demo/modelos" className="underline underline-offset-4">Ver todos os exemplos</Link>
              <Link href="/demo/rsvp" className="underline underline-offset-4">Como o convidado confirma presença</Link>
              <Link href="/demo/presentes" className="underline underline-offset-4">Como funciona a lista de presentes</Link>
              <Link href="/demo/privado" className="underline underline-offset-4">Site com senha</Link>
              <Link href="/demo/depois" className="underline underline-offset-4">A página depois da festa</Link>
            </div>
          </div>
        </section>

        <section className="px-4 py-20 sm:py-24">
          <div className="mx-auto grid max-w-6xl grid-cols-1 items-center gap-10 lg:grid-cols-2">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={asset("/photos/mesa.jpg")} alt="Mesa de jantar posta para a festa" className="aspect-[4/3] w-full rounded-lg object-cover" />
            <div>
              <h2 className="font-display text-4xl leading-tight text-wine sm:text-5xl">Para fornecedores e assessorias</h2>
              <p className="mt-5 max-w-lg text-lg text-wine/75">
                A vitrine é grátis. O pedido de orçamento já chega com data, número de convidados e orçamento do casal. A comissão só é cobrada quando um contrato é fechado pela plataforma.
              </p>
              <div className="mt-7 flex flex-wrap gap-3">
                <Link href="/painel-fornecedor/cadastro" className="rounded-lg bg-wine px-6 py-3 font-semibold text-white">
                  Criar vitrine grátis
                </Link>
                <Link href="/assessoria" className="rounded-lg border border-wine/25 px-6 py-3 font-semibold text-wine">
                  Painel da assessoria
                </Link>
              </div>
            </div>
          </div>
        </section>

        <section id="precos" className="border-t border-wine/10 px-4 py-20 sm:py-24">
          <div className="mx-auto max-w-6xl">
            <h2 className="font-display text-4xl text-wine sm:text-5xl">Quanto custa</h2>
            <p className="mt-4 max-w-xl text-lg text-wine/75">
              O site é grátis para começar. Os planos pagos são cobrados uma vez e diminuem a taxa sobre os presentes recebidos pelo PIX.
            </p>
            <div className="mt-12">
              <PricingCards />
            </div>
          </div>
        </section>
      </main>

      <footer className="bg-wine px-4 py-12 text-white">
        <div className="mx-auto flex max-w-6xl flex-col gap-6 md:flex-row md:items-center md:justify-between">
          <p className="font-display text-xl">NossoCasamento</p>
          <nav className="flex flex-wrap gap-x-5 gap-y-2 text-sm text-white/75">
            <Link href="/privacidade">Privacidade</Link>
            <Link href="/termos">Termos</Link>
            <Link href="/contato">Fale conosco</Link>
            <a href={INSTAGRAM_URL} target="_blank" rel="noreferrer">Instagram</a>
            <a href={`https://wa.me/${CONTACT_WHATSAPP}`}>WhatsApp</a>
            <a href={`mailto:${CONTACT_EMAIL}`}>E-mail</a>
          </nav>
        </div>
      </footer>
    </>
  );
}
