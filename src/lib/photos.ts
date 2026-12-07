// City and destination photos, keyed by the slug in data/cidades.yml and
// data/destinos.yml. All from Unsplash (free to use, credit optional); the
// page link is kept so the credits list can point back to each photo.
export type CityPhoto = {
  src: string;
  alt: string;
  unsplash: string;
};

const PHOTOS: Record<string, { id: string; alt: string }> = {
  belem: {
    id: "nqjWE4iQr9s",
    alt: "Casarão branco e igreja no centro histórico de Belém",
  },
  manaus: {
    id: "l7c4btKX97U",
    alt: "Fachada vermelha do Mercado Adolpho Lisboa, em Manaus",
  },
  "sao-luis": {
    id: "UnFAY5BUvYI",
    alt: "Rua de casarões coloniais no centro histórico de São Luís",
  },
  recife: {
    id: "jqnanFICfwo",
    alt: "Casarões coloridos numa rua do Bairro do Recife",
  },
  fortaleza: {
    id: "XllJAnJTZPU",
    alt: "Jangadas no mar calmo da orla de Fortaleza",
  },
  goiania: {
    id: "ly_AdLTS-TA",
    alt: "Prédios de Goiânia contra o céu do fim de tarde",
  },
  "sao-paulo": {
    id: "1sDnMcNgJUM",
    alt: "Obelisco e prédios de São Paulo vistos do alto, com o parque em primeiro plano",
  },
  "porto-alegre": {
    id: "JvlQlDEoBjw",
    alt: "Usina do Gasômetro iluminada pelo pôr do sol, em Porto Alegre",
  },
  "lencois-maranhenses": {
    id: "7rZLx5w1Kj0",
    alt: "Dunas brancas e lagoas azuis dos Lençóis Maranhenses vistas do alto",
  },
  jericoacoara: {
    id: "OtiHyK97nmY",
    alt: "Pedra Furada na praia de Jericoacoara",
  },
  "chapada-dos-veadeiros": {
    id: "YJmaVwc4-ig",
    alt: "Poço de água azul cercado de mata na Chapada dos Veadeiros, visto de cima",
  },
  florianopolis: {
    id: "IhknpZPSKnw",
    alt: "Beira-mar de Florianópolis vista do alto",
  },
  bonito: {
    id: "AXBFh6DimXE",
    alt: "Água azul da Gruta do Lago Azul, em Bonito",
  },
  "buenos-aires": {
    id: "-CJvgl9hmsw",
    alt: "Avenida 9 de Julio e prédios de Buenos Aires vistos do alto",
  },
  santiago: {
    id: "aN1v3FYMWMs",
    alt: "Prédios de Santiago com a Cordilheira dos Andes ao fundo",
  },
  "fernando-de-noronha": {
    id: "h-UU2PnN5a0",
    alt: "Morro Dois Irmãos e o mar azul de Fernando de Noronha",
  },
  cartagena: {
    id: "0W1wIA6kEsk",
    alt: "Casas coloridas na cidade murada de Cartagena",
  },
  lisboa: { id: "2N0PVuB0byQ", alt: "Bonde amarelo numa rua de Lisboa" },
  madri: {
    id: "_cQPd2DH5uY",
    alt: "Edifício Metrópolis e a Gran Vía de Madri vistos do alto",
  },
  "nova-york": {
    id: "5omwAMDxmkU",
    alt: "Prédios de Manhattan ao pôr do sol, em Nova York",
  },
};

export function cityPhoto(slug: string): CityPhoto | undefined {
  const p = PHOTOS[slug];
  if (!p) return undefined;
  return {
    src: `/fotos/${slug}.jpg`,
    alt: p.alt,
    unsplash: `https://unsplash.com/photos/${p.id}`,
  };
}

export function photoSlugs(): string[] {
  return Object.keys(PHOTOS);
}
