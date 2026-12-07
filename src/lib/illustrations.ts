// Images generated for letsGo (FLUX.1 schnell on Cloudflare Workers AI), kept
// in public/ilustracoes/. They illustrate; they are not photos of real trips.
export type Illustration = { src: string; alt: string };

const POST_COVERS: Record<string, Illustration> = {
  "lisboa-60-mil-milhas": {
    src: "/ilustracoes/post-lisboa.jpg",
    alt: "Telhados de Lisboa e o rio Tejo vistos da janela de um avião",
  },
  "como-juntar-milhas-sem-viajar": {
    src: "/ilustracoes/post-milhas.jpg",
    alt: "Dois cartões, algumas moedas e um avião de papel sobre papel creme",
  },
  "nova-tabela-de-resgate": {
    src: "/ilustracoes/post-tabela.jpg",
    alt: "Tabela de preços impressa com um lápis e óculos em cima",
  },
};

// Hand-mapped covers only. Generated covers are looked up on disk by
// post-covers.ts, which is server-only because this file reaches client code.
export function handPostCover(slug: string): Illustration | undefined {
  return Object.hasOwn(POST_COVERS, slug) ? POST_COVERS[slug] : undefined;
}

export const ABOUT = {
  mapa: {
    src: "/ilustracoes/sobre-mapa.jpg",
    alt: "Mapa de papel da América do Sul com uma rota marcada em linha coral",
  },
  estrada: {
    src: "/ilustracoes/sobre-estrada.jpg",
    alt: "Estrada sinuosa no meio da floresta, vista de cima",
  },
  cartao: {
    src: "/ilustracoes/sobre-cartao.jpg",
    alt: "Cartão de embarque em branco sobre uma toalha verde",
  },
  editor: {
    src: "/ilustracoes/sobre-editor.jpg",
    alt: "Mãos carimbando uma página de texto impressa",
  },
} satisfies Record<string, Illustration>;

const AGENT_ICONS: Record<string, Illustration> = {
  Pauteiro: {
    src: "/ilustracoes/agente-pauteiro.jpg",
    alt: "Caderno aberto com lápis e notas adesivas",
  },
  Redator: {
    src: "/ilustracoes/agente-redator.jpg",
    alt: "Caneta escrevendo numa folha de papel",
  },
  Checador: {
    src: "/ilustracoes/agente-checador.jpg",
    alt: "Lupa sobre um documento com um sinal de conferido",
  },
  Manutenção: {
    src: "/ilustracoes/agente-manutencao.jpg",
    alt: "Chave inglesa e engrenagem ao lado de papéis",
  },
};

export function agentIcon(name: string): Illustration | undefined {
  return AGENT_ICONS[name];
}

// Round pictures that trail the pointer over the home pillar list.
const PILLAR_IMAGES: Record<string, Illustration> = {
  milhas: {
    src: "/ilustracoes/pilar-milhas.jpg",
    alt: "Passaporte, cartão de embarque e um avião de papel sobre linho",
  },
  cartoes: {
    src: "/ilustracoes/pilar-cartoes.jpg",
    alt: "Dois cartões lisos e algumas moedas sobre uma mesa de madeira",
  },
  passagens: {
    src: "/ilustracoes/pilar-passagens.jpg",
    alt: "Asa do avião vista da janela, acima das nuvens",
  },
  hospedagem: {
    src: "/ilustracoes/pilar-hospedagem.jpg",
    alt: "Quarto simples de pousada com lençóis brancos e plantas na janela",
  },
  destinos: {
    src: "/ilustracoes/pilar-destinos.jpg",
    alt: "Mapa de papel aberto com uma bússola e uma xícara de café",
  },
  datas: {
    src: "/ilustracoes/pilar-datas.jpg",
    alt: "Calendário de parede com dias circulados em vermelho",
  },
  tendencias: {
    src: "/ilustracoes/pilar-tendencias.jpg",
    alt: "Saguão de aeroporto com janelas grandes e viajantes passando",
  },
  noticias: {
    src: "/ilustracoes/pilar-noticias.jpg",
    alt: "Jornal dobrado e uma xícara de café numa mesa de café",
  },
};

export function pillarImage(slug: string): Illustration | undefined {
  return PILLAR_IMAGES[slug];
}

export const TRAVELER: Illustration = {
  src: "/ilustracoes/viajante.jpg",
  alt: "Viajante com mochila",
};

export function illustrationFiles(): string[] {
  return [
    ...Object.values(POST_COVERS),
    ...Object.values(ABOUT),
    ...Object.values(AGENT_ICONS),
    ...Object.values(PILLAR_IMAGES),
    TRAVELER,
  ].map((i) => i.src);
}
