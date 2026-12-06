// The tool catalogue. `href: null` means not built in v1: shown as "em breve", no link.
export const PERSONAS = [
  "Todos",
  "Iniciante",
  "Família",
  "Fora do eixo",
  "Estrategista",
  "Experiência",
] as const;

export type Persona = Exclude<(typeof PERSONAS)[number], "Todos">;

export type Tool = {
  name: string;
  desc: string;
  personas: readonly Persona[];
  icon: string;
  href: string | null;
};

const ALL: readonly Persona[] = [
  "Iniciante",
  "Família",
  "Fora do eixo",
  "Estrategista",
  "Experiência",
];

export const TOOLS: readonly Tool[] = [
  {
    name: "Compensa em milhas ou em dinheiro?",
    desc: "Quanto vale cada milha naquele resgate.",
    personas: ["Iniciante", "Estrategista"],
    icon: "M5 3h14v18H5zM8 7h8M8 12h2M14 12h2M8 16h2M14 16h2",
    href: "/#ferramentas",
  },
  {
    name: "Simulador de transferência bonificada",
    desc: "Quantas milhas os pontos do cartão viram com o bônus do dia.",
    personas: ["Estrategista"],
    icon: "M4 8h13l-3-3M20 16H7l3 3",
    href: "#simulador",
  },
  {
    name: "Para onde vou com X milhas?",
    desc: "Destinos possíveis saindo da sua cidade.",
    personas: ["Fora do eixo", "Iniciante"],
    icon: "M12 22s7-6.2 7-12a7 7 0 1 0-14 0c0 5.8 7 12 7 12zM12 12a2 2 0 1 0 0-4 2 2 0 0 0 0 4",
    href: "/destinos/",
  },
  {
    name: "Quanto meu cartão rende por ano",
    desc: "Milhas por ano conforme o gasto mensal e o cartão.",
    personas: ["Iniciante"],
    icon: "M3 6h18v12H3zM3 10h18M7 15h4",
    href: null,
  },
  {
    name: "Comparador de cartões",
    desc: "O melhor cartão pelo seu gasto e pela sua renda.",
    personas: ["Iniciante", "Família"],
    icon: "M3 7h16a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H3zM3 7l12-3v3M16 13h.01",
    href: null,
  },
  {
    name: "Calendário de feriados 2027",
    desc: "Emendas, dias de folga e destinos para cada feriado.",
    personas: ["Família"],
    icon: "M4 5h16v16H4zM4 10h16M9 3v4M15 3v4",
    href: "/#feriados",
  },
  {
    name: "Orçamento real de viagem",
    desc: "O custo total da viagem, com custos de referência e fonte.",
    personas: ["Família", "Experiência"],
    icon: "M4 20V10M10 20V4M16 20v-8M22 20H2",
    href: null,
  },
  {
    name: "Monitor de validade de milhas",
    desc: "Quando os pontos vencem e o que fazer com eles.",
    personas: ["Iniciante"],
    icon: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18M12 7v5l3 3",
    href: null,
  },
  {
    name: "Calculadora de câmbio e IOF",
    desc: "Quanto custa uma compra em dólar no cartão, com a PTAX e o IOF.",
    personas: ["Experiência"],
    icon: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18M9 9.5c0-1.5 6-1.5 6 0s-6 2.5-6 5 6 1.5 6 0M12 6v12",
    href: "#cambio",
  },
  {
    name: "Checklist de viagem",
    desc: "Documentos, bagagem, seguro e prazos.",
    personas: ALL,
    icon: "M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01",
    href: null,
  },
  {
    name: "Quiz: qual programa é para você",
    desc: "O programa de milhas ideal pelo seu perfil.",
    personas: ["Iniciante"],
    icon: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18M9.5 9a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.7M12 17h.01",
    href: null,
  },
  {
    name: "Feeds por cidade",
    desc: "O que sai da sua cidade, direto no seu leitor de RSS.",
    personas: ALL,
    icon: "M6 16V11a6 6 0 1 1 12 0v5l2 2H4zM10 21h4",
    href: "/#rss",
  },
];
