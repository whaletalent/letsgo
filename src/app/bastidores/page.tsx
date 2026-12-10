import type { Metadata } from "next";
import { AgentTabs, type AgentView } from "@/components/bastidores/AgentTabs";
import {
  ApprovalBoard,
  SAMPLE_PITCHES,
} from "@/components/bastidores/ApprovalBoard";
import { CostTable } from "@/components/bastidores/CostTable";
import { PrList } from "@/components/bastidores/PrList";
import { readAgents } from "@/lib/agents";
import { countWord } from "@/lib/format";
import { getOpenPitches, getRecentPRs, getRepoCounts } from "@/lib/github";
import { REPO_URL } from "@/lib/site";
import { readUsage } from "@/lib/usage";

export const metadata: Metadata = {
  title: "Bastidores",
  description:
    "Como o letsGo é feito: quatro agentes de IA pautam, escrevem e checam, e uma pessoa aprova cada pauta e cada merge. Tudo num repositório público.",
};

// Portuguese copy per agent. The model and the "cannot" list come from
// .claude/agents/*.md, so they cannot drift from the real configuration.
const COPY: Record<
  string,
  { name: string; job: string; trigger: string; can: string[] }
> = {
  pauteiro: {
    name: "Pauteiro",
    job: "Propõe até 5 pautas por semana",
    trigger: "toda segunda-feira",
    can: [
      "Ler feriados, dados vencidos e sugestões de leitores",
      "Escrever as pautas num arquivo; um job confiável abre as issues",
    ],
  },
  redator: {
    name: "Redator",
    job: "Escreve o artigo, cuida do SEO e prepara o PR",
    trigger: "toda noite, uma pauta aprovada por vez",
    can: [
      "Escrever em content/ e data/",
      "Definir título, descrição e links internos",
      "Rodar o content:check antes de entregar",
    ],
  },
  checador: {
    name: "Checador",
    job: "Confere cada número e a promessa do título",
    trigger: "PR de agente que muda conteúdo",
    can: [
      "Ler o diff e os trechos das fontes",
      "Escrever o veredito; um job confiável o posta como comentário",
    ],
  },
  manutencao: {
    name: "Manutenção",
    job: "Links quebrados, dados vencidos e links internos",
    trigger: "todo dia 1º",
    can: [
      "Corrigir links e atualizar dados com fonte",
      "Ligar posts antigos aos novos",
    ],
  },
};

const AUTOS = [
  {
    t: "SEO check",
    d: "Tamanho do título e da descrição, slug e links internos, com scripts/seo-check.ts no CI.",
  },
  {
    t: "Guardas",
    d: "check-paths (pastas permitidas), pr-cap (teto diário de PRs) e a fila de aprovação.",
  },
  {
    t: "Dados diários",
    d: "Câmbio PTAX do Banco Central e o job de preços de rotas.",
  },
  {
    t: "Relatório mensal",
    d: "O CSV do Search Console vira uma issue com o que mais trouxe leitores.",
  },
  {
    t: "Promoções da semana",
    d: "O pauteiro coleta a cada 2 dias, um job abre os links e descarta os quebrados, e a lista sai sem revisão humana. Os links levam à página de cada promoção, de preferência o site oficial: confirme as regras lá antes de comprar.",
  },
];

const RULES = [
  "Todo número tem fonte e data. Sem fonte, o número não entra.",
  "Nunca inventar viagem, preço pago ou experiência pessoal.",
  "Dizer o que não compensa com a mesma clareza do que compensa.",
  "Escrever para quem sai de qualquer cidade, não só do eixo Rio–São Paulo.",
  "Frontmatter válido no schema; o CI recusa o PR se não for.",
  "Mexer só em content/ e data/. Código é tarefa de gente.",
];

const LOCKS = [
  {
    t: "Agentes não publicam",
    d: "Eles só escrevem arquivos, com token de leitura. Um job confiável valida e posta no GitHub.",
    bg: "bg-mint",
    icon: "M6 11h12v10H6zM8 11V7a4 4 0 0 1 8 0v4",
  },
  {
    t: "Só uma pessoa aprova",
    d: "Só o dono põe a etiqueta aprovada e faz o merge. O checador comenta e nunca aprova.",
    bg: "bg-sun/40",
    icon: "M3 12l9-9h8v8l-9 9zM16 8h.01",
  },
  {
    t: "Checador sem poder de veto",
    d: "Se acha problema, o comentário começa com “Mudanças pedidas” e o PR não ganha a etiqueta checado. Sem problema, ganha.",
    bg: "bg-[#F7CFC4]",
    icon: "M6 3v12M18 9a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM6 21a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM18 9a9 9 0 0 1-9 9",
  },
  {
    t: "No máximo 2 PRs por dia",
    d: "O teto diário de PRs de agente é conferido por um guarda antes de o redator começar.",
    bg: "bg-sand",
    icon: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18M12 7v5l3 3",
  },
];

const COSTS = [
  ["GitHub Pages", "Site estático, deploy a cada merge", "R$ 0"],
  ["GitHub Actions", "Minutos ilimitados em repositório público", "R$ 0"],
  ["Dados", "Banco Central, BrasilAPI, Travelpayouts", "R$ 0"],
  ["Busca e RSS", "Pagefind e feeds gerados no build", "R$ 0"],
  ["Agentes", "Claude Code no plano que o dono já paga", "já pago"],
];

const LATER = [
  "Domínio próprio",
  "Alertas por e-mail",
  "Conta com login",
  "Índice do milheiro",
  "Afiliados",
];

const WRAP = "mx-auto max-w-[1320px] px-[clamp(16px,3vw,40px)]";
const H2 = "serif text-[clamp(44px,5.6vw,84px)] leading-[0.95]";

export default async function BastidoresPage() {
  const [prs, counts, pitches] = await Promise.all([
    getRecentPRs(),
    getRepoCounts(),
    getOpenPitches(),
  ]);
  const usage = readUsage();
  const agents: AgentView[] = readAgents().map((a) => ({
    slug: a.slug,
    ...COPY[a.slug],
    model: a.model.charAt(0).toUpperCase() + a.model.slice(1),
    cannot: a.cannot,
  }));
  const known = counts.pitches + counts.inReview + counts.published > 0;
  const stat = (n: number) => String(n);
  const seeds =
    pitches.length > 0
      ? pitches.map((p) => ({ ref: `issue #${p.number}`, title: p.title }))
      : SAMPLE_PITCHES;

  return (
    <main>
      <header
        className={`${WRAP} flex flex-wrap items-end gap-[clamp(32px,5vw,72px)] pb-[clamp(56px,7vw,88px)] pt-[clamp(48px,7vw,104px)]`}
      >
        <div className="flex min-w-0 flex-[999_1_600px] flex-col gap-7">
          <p className="mono rise text-xs uppercase text-muted">
            Bastidores · código aberto
          </p>
          <h1
            className="serif rise text-[clamp(56px,8.4vw,128px)] leading-[0.9] tracking-[-0.035em]"
            style={{ animationDelay: "80ms" }}
          >
            {countWord(agents.length)} agentes escrevem.{" "}
            <em className="text-accent">Uma pessoa aprova.</em>
          </h1>
          <p
            className="rise max-w-[50ch] text-[clamp(17px,1.4vw,20px)] leading-normal text-muted"
            style={{ animationDelay: "160ms" }}
          >
            Agentes de IA pautam, escrevem e checam. Uma pessoa aprova cada
            pauta com uma etiqueta e cada artigo com um merge. Tudo acontece num
            repositório público, então dá para ver cada passo.
          </p>
        </div>
        <a
          href={REPO_URL}
          className="card glass rise flex min-w-0 flex-[1_1_320px] flex-col gap-[18px] rounded-[28px] !bg-ink p-6 !text-paper"
          style={{ animationDelay: "220ms" }}
        >
          <div className="flex items-center justify-between gap-3">
            <span className="mono text-[13px]">whaletalent/letsgo</span>
            <span className="mono rounded-full border border-paper/30 px-2.5 py-1.5 text-[11px]">
              Público · MIT
            </span>
          </div>
          {known ? (
            <dl className="grid grid-cols-3 gap-3">
              {[
                [stat(counts.pitches), "Pautas"],
                [stat(counts.inReview), "Em revisão"],
                [stat(counts.published), "Publicados"],
              ].map(([n, label], i) => (
                <div key={label} className="flex flex-col-reverse justify-end">
                  <dt className="mono mt-1 text-[11px] uppercase text-[#A9BBB7]">
                    {label}
                  </dt>
                  <dd
                    className={`serif text-[44px] leading-none ${i === 2 ? "text-accent" : ""}`}
                  >
                    {n}
                  </dd>
                </div>
              ))}
            </dl>
          ) : (
            <p className="text-[15px] leading-normal text-[#CFDAD7]">
              Contagem disponível depois do primeiro build com o GitHub.
            </p>
          )}
          {known && (
            <p className="text-[13px] text-[#CFDAD7]">
              Contagem do GitHub na hora do último deploy.
            </p>
          )}
        </a>
      </header>

      <section id="fluxo" className="bg-sand py-[clamp(72px,9vw,130px)]">
        <div className={WRAP}>
          <ApprovalBoard pitches={seeds} real={pitches.length > 0} />
        </div>
      </section>

      <section
        className={`${WRAP} flex flex-col gap-10 py-[clamp(72px,9vw,130px)]`}
      >
        <div className="max-w-[760px]">
          <p className="mono mb-[18px] text-xs uppercase text-muted">
            Os agentes · .claude/agents
          </p>
          <h2 className={H2}>
            {countWord(agents.length)} agentes,{" "}
            <em className="text-sea">cada um no seu quadrado</em>.
          </h2>
        </div>
        <AgentTabs agents={agents} />
        <div className="flex flex-col gap-4">
          <h3 className="mono text-xs font-normal uppercase text-muted">
            Automações sem IA
          </h3>
          <ul className="grid grid-cols-[repeat(auto-fit,minmax(220px,1fr))] gap-2.5">
            {AUTOS.map((a) => (
              <li
                key={a.t}
                className="flex flex-col gap-2 rounded-[20px] border border-dashed border-ink/25 p-5"
              >
                <span className="text-base font-semibold">{a.t}</span>
                <span className="text-sm leading-normal text-muted">{a.d}</span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="bg-ink py-[clamp(72px,9vw,130px)] text-paper">
        <div className={`${WRAP} flex flex-wrap gap-[clamp(32px,5vw,80px)]`}>
          <div className="flex min-w-0 flex-[1_1_380px] flex-col gap-6">
            <p className="mono text-xs uppercase text-[#A9BBB7]">
              O manual · docs/editorial.md
            </p>
            <h2 className={H2}>
              As regras que <em className="text-accent">nenhum agente pula</em>.
            </h2>
            <p className="max-w-[42ch] text-[17px] leading-relaxed text-[#CFDAD7]">
              O manual editorial fica no repositório e os agentes de conteúdo o
              seguem. Mudar uma regra é um PR como outro qualquer.
            </p>
          </div>
          <ol className="mono flex min-w-0 flex-[1_1_520px] list-none flex-col gap-[18px] rounded-[28px] border border-paper/10 bg-paper/5 p-[clamp(20px,3vw,32px)] text-sm leading-[1.6]">
            {RULES.map((r, i) => (
              <li key={r} className="flex gap-3.5">
                <span className="text-accent">
                  {String(i + 1).padStart(2, "0")}
                </span>
                <span>{r}</span>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section
        className={`${WRAP} flex flex-col gap-10 py-[clamp(72px,9vw,130px)]`}
      >
        <div className="max-w-[760px]">
          <p className="mono mb-[18px] text-xs uppercase text-muted">
            Travas de segurança
          </p>
          <h2 className={H2}>
            Repositório público, <em className="text-sea">porta trancada</em>.
          </h2>
        </div>
        <ul className="grid grid-cols-[repeat(auto-fit,minmax(260px,1fr))] gap-3">
          {LOCKS.map((l) => (
            <li
              key={l.t}
              className="card flex flex-col gap-3.5 rounded-3xl bg-white p-7"
            >
              <span
                className={`flex size-11 items-center justify-center rounded-[14px] ${l.bg}`}
              >
                <svg
                  width="20"
                  height="20"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d={l.icon} />
                </svg>
              </span>
              <h3 className="text-xl tracking-[-0.01em]">{l.t}</h3>
              <p className="text-[15px] leading-normal text-muted">{l.d}</p>
            </li>
          ))}
        </ul>
      </section>

      <section id="custo" className="bg-mint py-[clamp(72px,9vw,130px)]">
        <div className={`${WRAP} flex flex-wrap gap-[clamp(32px,5vw,80px)]`}>
          <div className="flex min-w-0 flex-[1_1_380px] flex-col gap-6">
            <p className="mono text-xs uppercase text-[#3C5652]">
              Quanto custa a v1
            </p>
            <h2 className={H2}>
              Zero reais <em className="text-sea">por mês</em>.
            </h2>
            <p className="max-w-[42ch] text-[17px] leading-relaxed text-[#3C5652]">
              Sem servidor, sem banco, sem nada que cobre por uso. O que precisa
              de dinheiro ficou para a v2.
            </p>
            <div className="mt-2 flex flex-col gap-2">
              <p className="mono text-[11px] uppercase text-[#3C5652]">
                Fica para a v2
              </p>
              <ul className="flex flex-wrap gap-2">
                {LATER.map((x) => (
                  <li
                    key={x}
                    className="rounded-full border border-ink/20 px-3.5 py-2 text-sm"
                  >
                    {x}
                  </li>
                ))}
              </ul>
            </div>
          </div>
          <div className="flex min-w-0 flex-[1_1_520px] flex-col gap-8">
            <ul className="overflow-hidden rounded-[28px] bg-white">
              {COSTS.map(([t, d, v], i) => (
                <li
                  key={t}
                  className={`flex items-center justify-between gap-4 px-6 py-[18px] ${i ? "border-t border-ink/10" : ""}`}
                >
                  <div className="min-w-0">
                    <div className="text-base font-semibold">{t}</div>
                    <div className="mt-0.5 text-[13px] text-muted">{d}</div>
                  </div>
                  <span
                    className={`mono flex-none text-[15px] ${v === "R$ 0" ? "" : "text-sea"}`}
                  >
                    {v}
                  </span>
                </li>
              ))}
            </ul>
            <CostTable rows={usage} />
          </div>
        </div>
      </section>

      <section
        id="historico"
        className="mx-auto flex max-w-[1100px] flex-col gap-8 px-[clamp(16px,3vw,40px)] py-[clamp(72px,9vw,130px)]"
      >
        <div className="flex flex-wrap items-end justify-between gap-5">
          <div>
            <p className="mono mb-[18px] text-xs uppercase text-muted">
              Últimos pull requests
            </p>
            <h2 className="serif text-[clamp(40px,5vw,72px)] leading-[0.95]">
              O histórico é público.
            </h2>
          </div>
          <span className="mono text-xs text-muted">
            Lista gerada no build pela API do GitHub
          </span>
        </div>
        <PrList prs={prs} />
      </section>
    </main>
  );
}
