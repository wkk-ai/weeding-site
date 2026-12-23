import { loadPlan, type PlanState } from "@/lib/planning";

/*
 * Marketplace de fornecedores (fases 2 a 4 do plano de negócios).
 * Tudo roda no navegador (localStorage) para funcionar na prévia estática do GitHub Pages.
 * A estrutura espelha db/schema.sql para a versão com servidor.
 * Fornecedores e preços daqui são FICTÍCIOS e aparecem sempre com o selo de exemplo.
 */

export const MARKET_KEY = "nossocasamento.mercado.v1";

/** Comissão sobre contrato fechado. Hipótese do plano de negócios (5% a 8%), em teste. */
export const COMMISSION = 0.06;
/** Comissão de indicação para assessoria. Hipótese do plano (1% do contrato), em teste. */
export const PLANNER_REFERRAL = 0.01;
/** Plano Pro do fornecedor. Preço em teste, não é dado de mercado. */
export const PRO_PRICE = 99;

/**
 * Custo do meio de pagamento, referência pública Asaas (asaas.com/precos-e-taxas, lida em 29/11/2026).
 * Mostrado separado da comissão, pago por quem paga a parcela.
 */
export const PAYMENT_FEES = {
  pix: { fixed: 1.99, pct: 0, label: "Pix" },
  boleto: { fixed: 1.99, pct: 0, label: "Boleto" },
  cartao: { fixed: 0.49, pct: 0.0299, label: "Cartão à vista" },
  cartao_parcelado: { fixed: 0.49, pct: 0.0399, label: "Cartão 7 a 12x" },
} as const;
export type PayMethod = keyof typeof PAYMENT_FEES;

export type CategoryId =
  | "espaco"
  | "buffet"
  | "decoracao"
  | "foto"
  | "beleza"
  | "vestido"
  | "musica"
  | "convites"
  | "doces";

export interface Category {
  id: CategoryId;
  label: string;
  phase: 2 | 3;
  /** Parte do orçamento total. Só preenchida quando há fonte (Casar.com + Assessoria VIP, dez/2025). */
  budgetShare?: number;
  order: number;
}

export const CATEGORIES: Category[] = [
  { id: "espaco", label: "Espaço", phase: 2, budgetShare: 0.1042, order: 1 },
  { id: "buffet", label: "Buffet", phase: 2, budgetShare: 0.1751, order: 2 },
  { id: "foto", label: "Foto e vídeo", phase: 2, order: 3 },
  { id: "decoracao", label: "Decoração", phase: 2, budgetShare: 0.0963, order: 4 },
  { id: "beleza", label: "Beleza", phase: 3, order: 5 },
  { id: "vestido", label: "Vestido e traje", phase: 3, order: 6 },
  { id: "musica", label: "Música", phase: 3, order: 7 },
  { id: "convites", label: "Convites", phase: 3, order: 8 },
  { id: "doces", label: "Bolo e doces", phase: 3, order: 9 },
];

export function categoryOf(id: CategoryId) {
  return CATEGORIES.find((c) => c.id === id) ?? CATEGORIES[0];
}

export interface City {
  id: string;
  label: string;
  phase: 2 | 3 | 4;
}

export const CITIES: City[] = [
  { id: "sao-paulo", label: "São Paulo", phase: 2 },
  { id: "grande-sp", label: "Grande São Paulo", phase: 3 },
  { id: "campinas", label: "Campinas", phase: 3 },
  { id: "rio", label: "Rio de Janeiro", phase: 4 },
  { id: "bh", label: "Belo Horizonte", phase: 4 },
  { id: "curitiba", label: "Curitiba", phase: 4 },
];

export function cityOf(id: string) {
  return CITIES.find((c) => c.id === id) ?? CITIES[0];
}

export type PriceUnit = "por_pessoa" | "fixo" | "por_hora";

export interface Pkg {
  id: string;
  name: string;
  unit: PriceUnit;
  price: number;
  hours?: number;
  minGuests?: number;
  maxGuests?: number;
  /** Adicional (open bar, hora extra): não entra no "a partir de". */
  addon?: boolean;
  includes: string[];
}

export interface Review {
  id: string;
  author: string;
  stars: number;
  quality: number;
  punctuality: number;
  value: number;
  service: number;
  text: string;
  date: string;
  verified: boolean;
  reply?: string;
}

export interface Vendor {
  id: string;
  name: string;
  category: CategoryId;
  city: string;
  district: string;
  capacityMin: number;
  capacityMax: number;
  pricing: "completo" | "a_partir";
  packages: Pkg[];
  blockedDates: string[];
  responseHours: number;
  responseRate: number;
  verified: boolean;
  pro: boolean;
  about: string;
  photo: string;
  reviews: Review[];
  demo: boolean;
  createdByUser?: boolean;
  /** Fornecedor de verdade, guardado no banco (não fica no navegador). */
  remote?: boolean;
  /** Já ligou a conta de recebimento no Asaas. */
  canReceive?: boolean;
}

export type ThreadStatus = "pedido" | "proposta" | "visita" | "contrato" | "recusado";

export interface Message {
  from: "casal" | "fornecedor" | "sistema";
  text: string;
  at: string;
}

export interface Installment {
  n: number;
  due: string;
  amount: number;
  paid: boolean;
  paidAt?: string;
  method?: PayMethod;
  /** Cobrança real já criada no Asaas (página de pagamento e Pix copia e cola). */
  payUrl?: string;
  pixCode?: string;
}

export interface Proposal {
  packageId: string;
  total: number;
  validUntil: string;
  depositPct: number;
  installments: number;
  note: string;
}

export interface Contract {
  signedCouple?: string;
  signedVendor?: string;
  signedAt?: string;
  installments: Installment[];
}

export interface Thread {
  id: string;
  vendorId: string;
  status: ThreadStatus;
  createdAt: string;
  guests: number;
  date: string;
  budget: number;
  style: string;
  messages: Message[];
  proposal?: Proposal;
  contract?: Contract;
  reviewed?: boolean;
  plannerId?: string;
  /** Pedido guardado no banco, com fornecedor de verdade. Muda só pelo servidor. */
  remote?: boolean;
  /** Texto do contrato guardado no banco no momento do aceite. */
  contractBody?: string[];
}

export interface PlannerCouple {
  id: string;
  names: string;
  date: string;
  city: string;
  guests: number;
  tasksOpen: number;
  hired: CategoryId[];
  demo: boolean;
}

export interface MarketState {
  version: 1;
  city: string;
  compare: string[];
  favorites: string[];
  threads: Thread[];
  customVendors: Vendor[];
  vendorEdits: Record<string, Partial<Pick<Vendor, "packages" | "blockedDates" | "pro" | "about" | "pricing">>>;
  reviewsAdded: Record<string, Review[]>;
  actingVendorId: string;
  categoryBudget: Partial<Record<CategoryId, number>>;
  waitlist: { service: string; at: string }[];
  checkins: string[];
  dayPlan: { time: string; what: string; who: string; done: boolean }[];
  plannerCouples: PlannerCouple[];
}

/* ---------- fornecedores fictícios ---------- */

const P = (name: string, unit: PriceUnit, price: number, includes: string[], extra: Partial<Pkg> = {}): Pkg => ({
  id: name.toLowerCase().normalize("NFD").replace(/[^\w]+/g, "-"),
  name,
  unit,
  price,
  includes,
  ...extra,
});

const R = (author: string, stars: number, text: string, date: string): Review => ({
  id: `${author}-${date}`,
  author,
  stars,
  quality: stars,
  punctuality: Math.max(3, stars - (author.length % 2)),
  value: Math.max(3, stars - (author.length % 3 === 0 ? 1 : 0)),
  service: stars,
  text,
  date,
  verified: false,
});

function V(v: Omit<Vendor, "demo" | "reviews" | "blockedDates" | "responseRate"> & Partial<Vendor>): Vendor {
  return {
    demo: true,
    reviews: [],
    blockedDates: [],
    responseRate: 0.95,
    ...v,
  };
}

export const DEMO_VENDORS: Vendor[] = [
  V({
    id: "espaco-jardim-aurora",
    name: "Jardim Aurora (exemplo)",
    category: "espaco",
    city: "sao-paulo",
    district: "Butantã",
    capacityMin: 60,
    capacityMax: 220,
    pricing: "completo",
    responseHours: 3,
    verified: true,
    pro: true,
    about: "Casa com jardim e salão envidraçado. Cerimônia e festa no mesmo lugar.",
    photo: "/photos/jardim.jpg",
    blockedDates: ["2027-08-14", "2027-09-11"],
    packages: [
      P("Sábado noite", "fixo", 24000, ["Salão e jardim por 8 horas", "Estacionamento", "Gerador"]),
      P("Sexta ou domingo", "fixo", 17500, ["Salão e jardim por 7 horas", "Estacionamento"]),
    ],
    reviews: [
      R("Camila e Rui", 5, "Jardim lindo no fim de tarde e equipe pontual.", "2026-06-20"),
      R("Bia e Leo", 4, "Ótimo espaço; estacionamento encheu cedo.", "2026-04-11"),
    ],
  }),
  V({
    id: "espaco-casa-dos-ipes",
    name: "Casa dos Ipês (exemplo)",
    category: "espaco",
    city: "sao-paulo",
    district: "Granja Viana",
    capacityMin: 80,
    capacityMax: 300,
    pricing: "completo",
    responseHours: 8,
    verified: true,
    pro: false,
    about: "Sítio a 40 minutos do centro, com capela e lago.",
    photo: "/photos/altar.jpg",
    packages: [
      P("Dia inteiro", "fixo", 31000, ["Capela", "Salão", "Suíte dos noivos", "Hospedagem de 4 quartos"]),
      P("Só festa", "fixo", 22000, ["Salão por 7 horas", "Suíte dos noivos"]),
    ],
    reviews: [R("Paula e Diego", 5, "A capela no lago rendeu as melhores fotos.", "2026-05-02")],
  }),
  V({
    id: "espaco-loft-vila",
    name: "Loft Vila Madalena (exemplo)",
    category: "espaco",
    city: "sao-paulo",
    district: "Vila Madalena",
    capacityMin: 30,
    capacityMax: 110,
    pricing: "a_partir",
    responseHours: 20,
    verified: false,
    pro: false,
    about: "Galpão industrial para mini wedding.",
    photo: "/photos/festa.jpg",
    packages: [P("Mini wedding", "fixo", 9800, ["Galpão por 6 horas", "Mobiliário básico"])],
  }),
  V({
    id: "buffet-sabor-de-casa",
    name: "Buffet Sabor de Casa (exemplo)",
    category: "buffet",
    city: "sao-paulo",
    district: "Mooca",
    capacityMin: 50,
    capacityMax: 400,
    pricing: "completo",
    responseHours: 2,
    verified: true,
    pro: true,
    about: "Cozinha brasileira, degustação para o casal e 4 convidados.",
    photo: "/photos/mesa.jpg",
    packages: [
      P("Jantar clássico", "por_pessoa", 245, ["Entrada, 2 pratos, sobremesa", "Bebidas não alcoólicas", "Garçons"], { minGuests: 80 }),
      P("Coquetel volante", "por_pessoa", 189, ["12 salgados", "3 mini pratos", "Bebidas não alcoólicas"], { minGuests: 60 }),
      P("Open bar (adicional)", "por_pessoa", 78, ["Cerveja, espumante e 2 drinks por 5 horas"], { addon: true }),
    ],
    reviews: [
      R("Lia e Gui", 5, "A degustação bateu com o dia. Ninguém ficou com fome.", "2026-07-12"),
      R("Teo e Ana", 5, "Garçons rápidos e educados.", "2026-03-28"),
      R("Rô e Fê", 4, "Comida ótima; sobremesa demorou um pouco.", "2026-02-14"),
    ],
  }),
  V({
    id: "buffet-mesa-farta",
    name: "Mesa Farta Eventos (exemplo)",
    category: "buffet",
    city: "sao-paulo",
    district: "Santana",
    capacityMin: 80,
    capacityMax: 500,
    pricing: "completo",
    responseHours: 6,
    verified: true,
    pro: false,
    about: "Churrasco e massas para festas grandes.",
    photo: "/photos/festa.jpg",
    packages: [
      P("Churrasco completo", "por_pessoa", 210, ["Carnes, acompanhamentos, saladas", "Bebidas não alcoólicas"], { minGuests: 100 }),
      P("Massas e risotos", "por_pessoa", 175, ["3 massas, 2 risotos, saladas"], { minGuests: 80 }),
    ],
    reviews: [R("Nina e Caio", 4, "Muito bom para festa grande.", "2026-01-30")],
  }),
  V({
    id: "buffet-folha-verde",
    name: "Folha Verde Gastronomia (exemplo)",
    category: "buffet",
    city: "sao-paulo",
    district: "Pinheiros",
    capacityMin: 30,
    capacityMax: 180,
    pricing: "a_partir",
    responseHours: 12,
    verified: true,
    pro: false,
    about: "Menu vegetariano e vegano.",
    photo: "/photos/flores.jpg",
    packages: [P("Menu vegetariano", "por_pessoa", 230, ["Entrada, 2 pratos, sobremesa"], { minGuests: 40 })],
  }),
  V({
    id: "foto-luz-de-domingo",
    name: "Luz de Domingo Fotografia (exemplo)",
    category: "foto",
    city: "sao-paulo",
    district: "Perdizes",
    capacityMin: 0,
    capacityMax: 9999,
    pricing: "completo",
    responseHours: 1,
    verified: true,
    pro: true,
    about: "Fotojornalismo de casamento. Entrega em 45 dias.",
    photo: "/photos/casal.jpg",
    blockedDates: ["2027-08-14"],
    packages: [
      P("Cobertura 8h", "fixo", 7800, ["2 fotógrafos", "Galeria online", "500+ fotos tratadas"], { hours: 8 }),
      P("Foto e filme", "fixo", 12900, ["2 fotógrafos", "1 videomaker", "Filme de 5 minutos"], { hours: 8 }),
      P("Hora extra (adicional)", "por_hora", 650, ["Por hora após o contratado"], { addon: true }),
    ],
    reviews: [
      R("Duda e Pedro", 5, "Pegaram cada lágrima do meu pai.", "2026-08-02"),
      R("Mel e Jô", 5, "Entregaram antes do prazo.", "2026-05-18"),
    ],
  }),
  V({
    id: "foto-retrato-claro",
    name: "Retrato Claro (exemplo)",
    category: "foto",
    city: "sao-paulo",
    district: "Tatuapé",
    capacityMin: 0,
    capacityMax: 9999,
    pricing: "completo",
    responseHours: 10,
    verified: false,
    pro: false,
    about: "Pacotes enxutos para mini wedding e civil.",
    photo: "/photos/risos.jpg",
    packages: [
      P("Civil 2h", "fixo", 1900, ["1 fotógrafo", "150 fotos"], { hours: 2 }),
      P("Festa 6h", "fixo", 4600, ["1 fotógrafo", "350 fotos"], { hours: 6 }),
    ],
  }),
  V({
    id: "deco-flor-de-laranjeira",
    name: "Flor de Laranjeira Decor (exemplo)",
    category: "decoracao",
    city: "sao-paulo",
    district: "Moema",
    capacityMin: 40,
    capacityMax: 300,
    pricing: "completo",
    responseHours: 4,
    verified: true,
    pro: true,
    about: "Flores naturais da estação, mobiliário próprio.",
    photo: "/photos/buque.jpg",
    packages: [
      P("Até 100 convidados", "fixo", 14500, ["Cerimônia", "Mesa dos noivos", "Centros de mesa"], { maxGuests: 100 }),
      P("Até 200 convidados", "fixo", 23800, ["Cerimônia", "Mesa dos noivos", "Centros de mesa", "Lounge"], { minGuests: 101, maxGuests: 200 }),
    ],
    reviews: [R("Isa e Bruno", 5, "Entregaram exatamente o moodboard.", "2026-06-07")],
  }),
  V({
    id: "deco-galho-seco",
    name: "Galho Seco Estúdio (exemplo)",
    category: "decoracao",
    city: "sao-paulo",
    district: "Lapa",
    capacityMin: 30,
    capacityMax: 150,
    pricing: "a_partir",
    responseHours: 16,
    verified: false,
    pro: false,
    about: "Decoração boho com flores secas.",
    photo: "/photos/flores.jpg",
    packages: [P("Boho essencial", "fixo", 8900, ["Arco de cerimônia", "Centros de mesa"])],
  }),
  V({
    id: "beleza-pincel-dourado",
    name: "Pincel Dourado Beauty (exemplo)",
    category: "beleza",
    city: "sao-paulo",
    district: "Jardins",
    capacityMin: 0,
    capacityMax: 9999,
    pricing: "completo",
    responseHours: 5,
    verified: true,
    pro: false,
    about: "Maquiagem e cabelo no local.",
    photo: "/photos/noiva.jpg",
    packages: [
      P("Noiva com teste", "fixo", 2400, ["Teste", "Make e cabelo no dia"]),
      P("Madrinha", "fixo", 520, ["Make e cabelo"]),
    ],
  }),
  V({
    id: "vestido-atelie-renda",
    name: "Ateliê Renda Fina (exemplo)",
    category: "vestido",
    city: "sao-paulo",
    district: "Bom Retiro",
    capacityMin: 0,
    capacityMax: 9999,
    pricing: "a_partir",
    responseHours: 24,
    verified: true,
    pro: false,
    about: "Aluguel e sob medida.",
    photo: "/photos/noiva.jpg",
    packages: [P("Aluguel com ajustes", "fixo", 4200, ["3 provas", "Ajustes inclusos"])],
  }),
  V({
    id: "musica-trio-lua",
    name: "Trio Lua Cheia (exemplo)",
    category: "musica",
    city: "sao-paulo",
    district: "Bela Vista",
    capacityMin: 0,
    capacityMax: 9999,
    pricing: "completo",
    responseHours: 6,
    verified: true,
    pro: false,
    about: "Cerimônia com violino, violão e voz. DJ parceiro para a festa.",
    photo: "/photos/festa.jpg",
    packages: [
      P("Cerimônia", "fixo", 2800, ["Trio", "Até 8 músicas"]),
      P("Cerimônia e festa", "fixo", 6900, ["Trio na cerimônia", "DJ 5 horas"], { hours: 5 }),
    ],
  }),
  V({
    id: "convites-papel-e-tinta",
    name: "Papel & Tinta (exemplo)",
    category: "convites",
    city: "sao-paulo",
    district: "Liberdade",
    capacityMin: 0,
    capacityMax: 9999,
    pricing: "completo",
    responseHours: 9,
    verified: false,
    pro: false,
    about: "Convite impresso que combina com o site do casal.",
    photo: "/photos/flores.jpg",
    packages: [P("Convite + envelope", "por_pessoa", 14, ["Impressão", "Envelope", "Arte igual ao site"])],
  }),
  V({
    id: "doces-acucar-mascavo",
    name: "Açúcar Mascavo Doces (exemplo)",
    category: "doces",
    city: "sao-paulo",
    district: "Aclimação",
    capacityMin: 0,
    capacityMax: 9999,
    pricing: "completo",
    responseHours: 7,
    verified: true,
    pro: false,
    about: "Bolo cenográfico ou real, doces finos.",
    photo: "/photos/mesa.jpg",
    packages: [
      P("Bolo + 4 doces por pessoa", "por_pessoa", 32, ["Bolo de 3 andares", "Doces finos"]),
    ],
  }),
  V({
    id: "campinas-quinta-sol",
    name: "Quinta do Sol (exemplo)",
    category: "espaco",
    city: "campinas",
    district: "Sousas",
    capacityMin: 60,
    capacityMax: 250,
    pricing: "completo",
    responseHours: 5,
    verified: true,
    pro: false,
    about: "Fazenda com pomar.",
    photo: "/photos/jardim.jpg",
    packages: [P("Sábado", "fixo", 19000, ["Salão e pomar por 8 horas"])],
  }),
  V({
    id: "campinas-buffet-trigo",
    name: "Buffet Trigo (exemplo)",
    category: "buffet",
    city: "campinas",
    district: "Cambuí",
    capacityMin: 50,
    capacityMax: 300,
    pricing: "completo",
    responseHours: 4,
    verified: true,
    pro: false,
    about: "Menu italiano.",
    photo: "/photos/mesa.jpg",
    packages: [P("Jantar italiano", "por_pessoa", 198, ["Antepasto, 2 massas, sobremesa"], { minGuests: 60 })],
  }),
  V({
    id: "grande-sp-foto-horizonte",
    name: "Horizonte Fotos (exemplo)",
    category: "foto",
    city: "grande-sp",
    district: "Santo André",
    capacityMin: 0,
    capacityMax: 9999,
    pricing: "completo",
    responseHours: 3,
    verified: true,
    pro: false,
    about: "Cobertura no ABC.",
    photo: "/photos/beijo.jpg",
    packages: [P("Cobertura 7h", "fixo", 5200, ["1 fotógrafo", "Galeria online"], { hours: 7 })],
  }),
];

/* ---------- estado ---------- */

export function emptyMarket(): MarketState {
  return {
    version: 1,
    city: "sao-paulo",
    compare: [],
    favorites: [],
    threads: [],
    customVendors: [],
    vendorEdits: {},
    reviewsAdded: {},
    actingVendorId: "buffet-sabor-de-casa",
    categoryBudget: {},
    waitlist: [],
    checkins: [],
    dayPlan: [
      { time: "14:00", what: "Beleza no hotel", who: "Beleza", done: false },
      { time: "16:30", what: "Fotos do casal", who: "Foto", done: false },
      { time: "17:30", what: "Cerimônia", who: "Espaço", done: false },
      { time: "19:00", what: "Jantar servido", who: "Buffet", done: false },
      { time: "21:00", what: "Corte do bolo", who: "Doces", done: false },
    ],
    plannerCouples: [
      { id: "demo-ana-lu", names: "Ana & Lu (exemplo)", date: "2027-05-22", city: "São Paulo", guests: 90, tasksOpen: 6, hired: ["espaco", "buffet"], demo: true },
      { id: "demo-rafa-bia", names: "Rafa & Bia (exemplo)", date: "2027-10-09", city: "Campinas", guests: 160, tasksOpen: 11, hired: ["espaco"], demo: true },
    ],
  };
}

export function loadMarket(): MarketState {
  if (typeof window === "undefined") return emptyMarket();
  try {
    const raw = localStorage.getItem(MARKET_KEY);
    if (!raw) return emptyMarket();
    const parsed = JSON.parse(raw) as MarketState;
    if (parsed.version !== 1) return emptyMarket();
    return { ...emptyMarket(), ...parsed };
  } catch {
    return emptyMarket();
  }
}

export function saveMarket(state: MarketState) {
  if (typeof window === "undefined") return;
  localStorage.setItem(MARKET_KEY, JSON.stringify(state));
}

export function allVendors(m: MarketState): Vendor[] {
  return [...DEMO_VENDORS, ...m.customVendors].map((v) => {
    const edit = m.vendorEdits[v.id] ?? {};
    return {
      ...v,
      ...edit,
      reviews: [...(m.reviewsAdded[v.id] ?? []), ...v.reviews],
    };
  });
}

export function vendorById(m: MarketState, id: string) {
  return allVendors(m).find((v) => v.id === id);
}

/** Fornecedor novo de verdade ainda não tem pedido respondido: não inventar tempo de resposta. */
export function hasResponseStats(v: Vendor) {
  return !v.remote || v.responseRate > 0;
}

export function responseLabel(v: Vendor) {
  if (!hasResponseStats(v)) return "vitrine nova, tempo de resposta ainda não medido";
  return v.responseHours < 1 ? "costuma responder em menos de 1h" : `costuma responder em ${v.responseHours}h`;
}

/* ---------- preço ---------- */

export function pkgFits(p: Pkg, guests: number) {
  if (p.minGuests && guests < p.minGuests) return false;
  if (p.maxGuests && guests > p.maxGuests) return false;
  return true;
}

export function pkgTotal(p: Pkg, guests: number) {
  if (p.unit === "por_pessoa") return p.price * Math.max(guests, p.minGuests ?? 0);
  if (p.unit === "por_hora") return p.price * (p.hours ?? 1);
  return p.price;
}

export function unitLabel(p: Pkg) {
  if (p.unit === "por_pessoa") return "por pessoa";
  if (p.unit === "por_hora") return "por hora";
  return "pacote";
}

/** Menor total entre pacotes que servem para o número de convidados. */
export function fromPrice(v: Vendor, guests: number) {
  const main = v.packages.filter((p) => !p.addon && p.unit !== "por_hora");
  const fit = main.filter((p) => pkgFits(p, guests));
  const pool = fit.length ? fit : main;
  if (!pool.length) return 0;
  return Math.min(...pool.map((p) => pkgTotal(p, guests)));
}

export function avgStars(v: Vendor) {
  if (!v.reviews.length) return 0;
  return v.reviews.reduce((s, r) => s + r.stars, 0) / v.reviews.length;
}

export function isFree(v: Vendor, date: string) {
  return !date || !v.blockedDates.includes(date);
}

/** Ordem de busca por desempenho (não por quem paga): preço completo, resposta, avaliação. */
export function rankScore(v: Vendor) {
  return (
    (v.pricing === "completo" ? 3 : 0) +
    (v.responseHours <= 24 ? 2 : 0) +
    (v.responseHours <= 4 ? 1 : 0) +
    avgStars(v) +
    (v.verified ? 1 : 0) +
    Math.min(v.reviews.length, 5) * 0.2
  );
}

export function money(n: number) {
  return n.toLocaleString("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 });
}

export function money2(n: number) {
  return n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

export function payFee(method: PayMethod, amount: number) {
  const f = PAYMENT_FEES[method];
  return Math.round((f.fixed + amount * f.pct) * 100) / 100;
}

/* ---------- pedidos, contratos e progresso ---------- */

export function newId(prefix: string) {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
}

export function nowIso() {
  return new Date().toISOString();
}

export function addDays(iso: string, days: number) {
  const d = new Date(iso);
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

export function buildInstallments(total: number, depositPct: number, count: number, weddingDate: string): Installment[] {
  const deposit = Math.round(total * depositPct);
  const rest = total - deposit;
  const n = Math.max(1, count);
  const today = new Date();
  const end = weddingDate ? new Date(weddingDate) : new Date(today.getFullYear() + 1, today.getMonth(), 1);
  end.setDate(end.getDate() - 15);
  const span = Math.max(1, end.getTime() - today.getTime());
  const list: Installment[] = [{ n: 0, due: today.toISOString().slice(0, 10), amount: deposit, paid: false }];
  const base = Math.floor(rest / n);
  for (let i = 1; i <= n; i++) {
    const due = new Date(today.getTime() + (span * i) / n);
    list.push({
      n: i,
      due: due.toISOString().slice(0, 10),
      amount: i === n ? rest - base * (n - 1) : base,
      paid: false,
    });
  }
  return list.filter((x) => x.amount > 0);
}

export function contractTotal(t: Thread) {
  return t.contract?.installments.reduce((s, i) => s + i.amount, 0) ?? t.proposal?.total ?? 0;
}

export function paidTotal(t: Thread) {
  return t.contract?.installments.filter((i) => i.paid).reduce((s, i) => s + i.amount, 0) ?? 0;
}

export function signed(t: Thread) {
  return Boolean(t.contract?.signedCouple && t.contract?.signedVendor);
}

export function hiredThreads(m: MarketState) {
  return m.threads.filter((t) => t.status === "contrato" && signed(t));
}

export function hiredCategories(m: MarketState): CategoryId[] {
  const out = new Set<CategoryId>();
  for (const t of hiredThreads(m)) {
    const v = vendorById(m, t.vendorId);
    if (v) out.add(v.category);
  }
  return [...out];
}

export function categoryBudget(m: MarketState, plan: PlanState, c: Category) {
  const own = m.categoryBudget[c.id];
  if (own != null) return own;
  if (c.budgetShare && plan.budget) return Math.round(plan.budget * c.budgetShare);
  return 0;
}

export interface Progress {
  pct: number;
  missingCategories: Category[];
  dueInstallments: { thread: Thread; vendor: Vendor; inst: Installment }[];
  pendingGuests: number;
  openTasks: number;
  openRequests: Thread[];
  contracted: number;
  paid: number;
}

export function progressOf(m: MarketState, plan: PlanState): Progress {
  const hired = hiredCategories(m);
  const core = CATEGORIES.filter((c) => c.phase === 2);
  const missingCategories = CATEGORIES.filter((c) => !hired.includes(c.id));
  const dueInstallments: Progress["dueInstallments"] = [];
  let contracted = 0;
  let paid = 0;
  for (const t of hiredThreads(m)) {
    const v = vendorById(m, t.vendorId);
    if (!v) continue;
    contracted += contractTotal(t);
    paid += paidTotal(t);
    for (const inst of t.contract?.installments ?? []) {
      if (!inst.paid) dueInstallments.push({ thread: t, vendor: v, inst });
    }
  }
  dueInstallments.sort((a, b) => a.inst.due.localeCompare(b.inst.due));
  const pendingGuests = plan.guests.filter((g) => g.status === "pending").length;
  const openTasks = plan.tasks.filter((t) => !t.done).length;
  const openRequests = m.threads.filter((t) => t.status === "pedido" || t.status === "proposta" || t.status === "visita");
  const parts = [
    core.filter((c) => hired.includes(c.id)).length / core.length,
    plan.tasks.length ? plan.tasks.filter((t) => t.done).length / plan.tasks.length : 0,
    plan.guests.length ? plan.guests.filter((g) => g.status !== "pending").length / plan.guests.length : 0,
    contracted ? paid / contracted : 0,
  ];
  const pct = Math.round((parts.reduce((s, x) => s + x, 0) / parts.length) * 100);
  return { pct, missingCategories, dueInstallments, pendingGuests, openTasks, openRequests, contracted, paid };
}

export function monthsLeft(date: string): number | null {
  if (!date) return null;
  const [y, mo] = date.split("-").map(Number);
  const now = new Date();
  return Math.max(0, (y - now.getFullYear()) * 12 + (mo - 1 - now.getMonth()));
}

export function currentPlan() {
  return loadPlan();
}

export function cityIdFromPlan(plan: PlanState) {
  const c = plan.city.toLowerCase();
  if (c.includes("campinas")) return "campinas";
  if (c.includes("rio")) return "rio";
  if (c.includes("belo")) return "bh";
  if (c.includes("curitiba")) return "curitiba";
  return "sao-paulo";
}

export function contractText(t: Thread, v: Vendor, plan: PlanState) {
  const p = t.proposal;
  const pkg = v.packages.find((x) => x.id === p?.packageId);
  const names = plan.p1 && plan.p2 ? `${plan.p1} e ${plan.p2}` : "o casal";
  return [
    `CONTRATO DE PRESTAÇÃO DE SERVIÇO PARA CASAMENTO (modelo de demonstração)`,
    `Contratante: ${names}. Contratado: ${v.name}.`,
    `Serviço: ${categoryOf(v.category).label}, pacote "${pkg?.name ?? "personalizado"}", para ${t.guests} convidados em ${t.date ? t.date.split("-").reverse().join("/") : "data a definir"}.`,
    `Inclui: ${(pkg?.includes ?? []).join("; ") || "conforme proposta"}.`,
    `Valor total: ${money2(p?.total ?? 0)}, com sinal de ${Math.round((p?.depositPct ?? 0) * 100)}% e ${p?.installments ?? 1} parcela(s) até 15 dias antes do evento, pagas pela plataforma.`,
    `Cancelamento pelo casal: sinal não devolvido; parcelas pagas além do sinal devolvidas conforme regra acordada na proposta.`,
    `Remarcação: uma remarcação sem custo com 90 dias de antecedência, sujeita à agenda do contratado.`,
    `Cancelamento pelo contratado: devolução integral do valor pago.`,
    `Disputas: mediação pela plataforma em até 5 dias úteis, com base nas mensagens registradas.`,
    plan.assessora
      ? `Indicação: a assessoria ${plan.assessoraNome} recebe ${Math.round(PLANNER_REFERRAL * 100)}% deste contrato, pago pela plataforma (percentual em teste).`
      : `Indicação: nenhuma assessoria recebe comissão sobre este contrato.`,
    `Este texto é um modelo de demonstração e precisa de revisão jurídica antes de uso real.`,
  ];
}
