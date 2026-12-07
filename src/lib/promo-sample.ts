import type { Promo } from "@/lib/promos";

// Made-up cards to judge the promo rail in `next dev` only; never built
// into the site. Plan 05 feeds the rail from data/generated/promocoes.json.
export const SAMPLE_PROMOS: Promo[] = [
  {
    title: "Transferência bonificada na Azul",
    highlight: "até 100% de bônus",
    url: "https://www.voeazul.com.br",
    source: "voeazul.com.br",
    checkedAt: "2026-12-07",
    validUntil: "2026-12-12",
  },
  {
    title: "Miami por 17 mil milhas",
    highlight: "Saindo de São Paulo",
    url: "https://www.smiles.com.br",
    source: "smiles.com.br",
    checkedAt: "2026-12-07",
  },
  {
    title: "Lisboa em promoção na TAP",
    highlight: "ida e volta desde R$ 3.290",
    url: "https://www.flytap.com",
    source: "flytap.com",
    checkedAt: "2026-12-07",
    validUntil: "2026-12-10",
  },
  {
    title: "Compra de pontos Livelo",
    highlight: "até 50% de desconto",
    url: "https://www.livelo.com.br",
    source: "livelo.com.br",
    checkedAt: "2026-12-07",
  },
  {
    title: "Santiago por 12 mil milhas",
    highlight: "Saindo de Belém",
    url: "https://latampass.latam.com",
    source: "latampass.latam.com",
    checkedAt: "2026-12-07",
    validUntil: "2026-12-15",
  },
  {
    title: "Clube Smiles com bônus extra",
    highlight: "3 meses com 20% a mais",
    url: "https://www.smiles.com.br",
    source: "smiles.com.br",
    checkedAt: "2026-12-07",
  },
];
