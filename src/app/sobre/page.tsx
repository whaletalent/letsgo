import type { Metadata } from "next";
import { Picture } from "@/components/Picture";
import { ABOUT, agentIcon } from "@/lib/illustrations";
import { SuggestionForm } from "@/components/SuggestionForm";
import { cityPhoto, photoSlugs } from "@/lib/photos";
import { REPO_URL } from "@/lib/site";
import { getCities, getDestinations } from "@/lib/data";

export const metadata: Metadata = {
  title: "Sobre",
  description:
    "O letsGo é um projeto de portfólio: um blog de viagem barata e milhas, escrito por agentes de IA e aprovado por uma pessoa.",
};

function photoCredits() {
  const names = Object.fromEntries(
    [...getCities(), ...getDestinations()].map((p) => [p.slug, p.name]),
  );
  return photoSlugs().flatMap((slug) => {
    const photo = cityPhoto(slug);
    return photo && names[slug]
      ? [{ slug, name: names[slug], unsplash: photo.unsplash }]
      : [];
  });
}

const MONEY = [
  {
    t: "Sem afiliados",
    d: "Nenhum link paga comissão. Cartão ruim aparece como ruim.",
    bg: "bg-mint",
    icon: "M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1",
  },
  {
    t: "Sem anúncios",
    d: "Nada de banner, pop-up ou conteúdo patrocinado.",
    bg: "bg-sun/40",
    icon: "M4 7h16v12H4zM9 7V5h6v2",
  },
  {
    t: "Sem cadastro",
    d: "Nenhum e-mail, nenhuma senha. O que você salva fica no seu navegador.",
    bg: "bg-accent/30",
    icon: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18M5.6 5.6l12.8 12.8",
  },
  {
    t: "Data em tudo",
    d: "Todo número mostra a fonte e quando foi conferido pela última vez.",
    bg: "bg-sand",
    icon: "M4 5h16v16H4zM4 10h16M9 3v4M15 3v4",
  },
];

const PROCESS = [
  [
    "Agentes com função",
    "Quatro agentes, cada um com um papel e permissões próprias: pautar, escrever, checar e manter. O que não precisa de IA é script.",
  ],
  [
    "Uma pessoa no comando",
    "Nenhum texto vai ao ar sem uma etiqueta e um merge humanos. Os agentes propõem; quem decide é gente.",
  ],
  [
    "Tudo versionado",
    "Pauta é issue, artigo é pull request, dado é arquivo com data. Qualquer pessoa pode auditar o histórico.",
  ],
  [
    "Custo zero",
    "GitHub Pages, Actions de repositório público e APIs grátis. Nenhuma assinatura além da do Claude.",
  ],
];

const TEAM = [
  { name: "Pauteiro", role: "Agente · propõe pautas" },
  { name: "Redator", role: "Agente · escreve o PR e cuida do SEO" },
  { name: "Checador", role: "Agente · confere as fontes" },
  { name: "Manutenção", role: "Agente · mantém dados e links em dia" },
];

const FAQ = [
  [
    "Quem escreve os textos?",
    "Agentes de IA, cada um com um papel. Todo texto passa por um agente checador e só é publicado depois que uma pessoa lê a prévia e faz o merge.",
  ],
  [
    "O letsGo vende passagens ou ganha comissão?",
    "Não. Esta versão não tem afiliados, anúncios nem parcerias. A compra é sempre no site da companhia ou do programa que você escolher.",
  ],
  [
    "De onde vêm os números?",
    "De fontes públicas com data: tabelas dos programas, câmbio do Banco Central, feriados oficiais e preços de passagem de uma API gratuita. Cada número no texto aponta para a fonte.",
  ],
  [
    "Vocês guardam meus dados?",
    "Não. Não há conta nem e-mail. O que você salva fica só no seu navegador, e você apaga quando quiser.",
  ],
  [
    "Posso ver como funciona por dentro?",
    "Pode. O repositório é aberto: pautas, pull requests, o manual editorial dos agentes e os workflows estão lá.",
  ],
];

const WRAP = "mx-auto max-w-[1320px] px-[clamp(16px,3vw,40px)]";
const H2 = "serif text-[clamp(44px,5.6vw,84px)] leading-[0.95]";

export default function SobrePage() {
  return (
    <main>
      <header
        className={`${WRAP} flex flex-wrap items-center gap-[clamp(32px,5vw,72px)] pb-[clamp(56px,7vw,96px)] pt-[clamp(48px,7vw,104px)]`}
      >
        <div className="flex min-w-0 flex-[1_1_560px] flex-col gap-7">
          <p className="mono rise text-xs uppercase text-muted">
            Sobre o letsGo
          </p>
          <h1
            className="serif rise text-[clamp(56px,8vw,120px)] leading-[0.9] tracking-[-0.035em]"
            style={{ animationDelay: "80ms" }}
          >
            Um blog de viagem <em className="text-accent">feito em público</em>.
          </h1>
          <p
            className="rise max-w-[48ch] text-[clamp(17px,1.4vw,20px)] leading-normal text-muted"
            style={{ animationDelay: "160ms" }}
          >
            O letsGo é um projeto de portfólio: um blog sobre viajar barato e
            usar milhas, escrito por agentes de IA e aprovado por uma pessoa. O
            código, as pautas e cada artigo ficam abertos no GitHub.
          </p>
        </div>
        <div
          className="rise grid min-w-0 flex-[1_1_380px] grid-cols-2 gap-3"
          style={{ animationDelay: "220ms" }}
        >
          <Picture
            {...ABOUT.mapa}
            label="Foto · mapa"
            eager
            ratio="3/4"
            className="!rounded-[999px_999px_24px_24px]"
          />
          <div className="flex flex-col gap-3 pt-12">
            <Picture
              {...ABOUT.estrada}
              label="Foto · estrada"
              eager
              ratio="1/1"
              round
            />
            <Picture
              {...ABOUT.cartao}
              label="Foto · cartão de embarque"
              eager
              ratio="1/1"
              className="!rounded-3xl"
            />
          </div>
        </div>
      </header>

      <section className="bg-ink py-[clamp(72px,9vw,130px)] text-paper">
        <div className={WRAP}>
          <p className="mono mb-[18px] text-xs uppercase text-paper/70">
            O que o projeto mostra
          </p>
          <h2 className={`${H2} mb-12 max-w-[16ch]`}>
            Não é mágica. <em className="text-accent">É processo</em>.
          </h2>
          <ol className="grid grid-cols-[repeat(auto-fit,minmax(260px,1fr))] gap-px overflow-hidden rounded-[28px] bg-paper/15">
            {PROCESS.map(([t, d], i) => (
              <li key={t} className="flex flex-col gap-3.5 bg-ink p-8">
                <span className="mono text-xs text-accent">
                  {String(i + 1).padStart(2, "0")}
                </span>
                <h3 className="text-[22px] font-semibold">{t}</h3>
                <p className="text-base leading-normal text-paper/80">{d}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section
        id="transparencia"
        className={`${WRAP} flex flex-wrap gap-[clamp(32px,5vw,80px)] py-[clamp(72px,9vw,130px)]`}
      >
        <div className="flex min-w-0 flex-[1_1_380px] flex-col gap-6">
          <p className="mono text-xs uppercase text-muted">Transparência</p>
          <h2 className={H2}>
            Por que o letsGo <em className="text-teal">não ganha dinheiro</em>.
          </h2>
          <p className="max-w-[42ch] text-[17px] leading-relaxed text-muted">
            Nesta versão não há afiliado, anúncio nem cadastro. Assim nenhuma
            recomendação tem motivo para mudar, e nenhum dado de leitor precisa
            ser guardado.
          </p>
        </div>
        <ul className="flex min-w-0 flex-[1_1_520px] flex-col gap-2.5">
          {MONEY.map((m) => (
            <li
              key={m.t}
              className="flex items-start gap-[18px] rounded-[22px] bg-white px-6 py-[22px]"
            >
              <span
                className={`flex size-11 flex-none items-center justify-center rounded-[14px] ${m.bg}`}
              >
                <svg
                  width="18"
                  height="18"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                  className="text-ink"
                >
                  <path d={m.icon} />
                </svg>
              </span>
              <div>
                <h3 className="text-lg font-semibold">{m.t}</h3>
                <p className="mt-1.5 text-[15px] leading-normal text-muted">
                  {m.d}
                </p>
              </div>
            </li>
          ))}
        </ul>
      </section>

      <section className="bg-mint py-[clamp(72px,9vw,130px)]">
        <div className={WRAP}>
          <p className="mono mb-[18px] text-xs uppercase text-muted">
            Quem escreve e quem aprova
          </p>
          <h2 className={`${H2} mb-10`}>
            Agentes escrevem. <em className="text-teal">Gente assina</em>.
          </h2>
          <ul className="grid grid-cols-[repeat(auto-fill,minmax(220px,1fr))] gap-6">
            {TEAM.map((t) => (
              <li
                key={t.name}
                className="flex flex-col gap-3 rounded-[28px] bg-white p-5"
              >
                <Picture
                  src={agentIcon(t.name)?.src}
                  alt=""
                  decorative
                  label="Ícone · agente"
                  ratio="1/1"
                  round
                  className="mx-auto w-full [&_img]:scale-[1.3]"
                />
                <h3 className="mt-2 text-center text-lg font-semibold">
                  {t.name}
                </h3>
                <p className="text-center text-sm text-muted">{t.role}</p>
              </li>
            ))}
            <li className="flex flex-col gap-3 rounded-[28px] bg-white p-5">
              <Picture
                {...ABOUT.editor}
                label="Foto · editor"
                ratio="1/1"
                round
                className="mx-auto w-full"
              />
              <h3 className="mt-2 text-center text-lg font-semibold">
                <a
                  href="https://github.com/whaletalent"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  whaletalent
                </a>
              </h3>
              <p className="text-center text-sm text-muted">
                Humano · aprova e faz o merge
              </p>
            </li>
          </ul>
        </div>
      </section>

      <section
        id="relato"
        className="mx-auto max-w-[1100px] px-[clamp(16px,3vw,40px)] py-[clamp(72px,9vw,130px)]"
      >
        <div className="rounded-[36px] bg-white p-[clamp(24px,4vw,56px)] shadow-[0_40px_80px_-50px_rgba(16,32,31,0.4)]">
          <SuggestionForm />
        </div>
      </section>

      <section className="mx-auto max-w-[1100px] px-[clamp(16px,3vw,40px)] pb-[clamp(72px,9vw,130px)]">
        <h2 className="serif mb-8 text-[clamp(40px,5vw,72px)] leading-[0.95]">
          Perguntas frequentes
        </h2>
        <div className="border-t border-ink/15">
          {FAQ.map(([q, a]) => (
            <details key={q} className="group border-b border-ink/15">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-6 [&::-webkit-details-marker]:hidden">
                <span className="text-[clamp(18px,1.8vw,22px)] font-semibold tracking-[-0.01em]">
                  {q}
                </span>
                <span
                  aria-hidden="true"
                  className="flex size-11 flex-none items-center justify-center rounded-full bg-sand transition-transform duration-300 group-open:rotate-45"
                >
                  <svg
                    width="16"
                    height="16"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                  >
                    <path d="M12 5v14M5 12h14" />
                  </svg>
                </span>
              </summary>
              <p className="max-w-[64ch] pb-6 text-[17px] leading-relaxed text-muted">
                {a}
              </p>
            </details>
          ))}
        </div>
        <p className="mt-8 text-base text-muted">
          Outra dúvida? Abra uma discussão em{" "}
          <a href={REPO_URL} className="font-semibold text-teal">
            <span className="u">github.com/whaletalent/letsgo</span>
          </a>
        </p>
      </section>

      <section
        id="fotos"
        className="mx-auto max-w-[1100px] scroll-mt-28 px-[clamp(16px,3vw,40px)] pb-[clamp(72px,9vw,130px)]"
      >
        <h2 className="serif mb-4 text-[clamp(32px,4vw,52px)] leading-[0.95]">
          Créditos das fotos
        </h2>
        <p className="mb-6 max-w-[60ch] text-base text-muted">
          As fotos das cidades vêm do Unsplash, de uso livre. Cada nome leva à
          foto original, com o nome de quem a fez.
        </p>
        <ul className="flex flex-wrap gap-x-5 gap-y-2 text-[15px]">
          {photoCredits().map((c) => (
            <li key={c.slug}>
              <a href={c.unsplash} className="lnk">
                <span className="u">{c.name}</span>
              </a>
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}
