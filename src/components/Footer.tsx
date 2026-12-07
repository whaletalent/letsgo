import Link from "next/link";
import { withBase } from "@/lib/format";
import { REPO_URL } from "@/lib/site";

// `file` links point at other sites: plain <a>, href as is.
type FooterLink = { label: string; href: string; file?: boolean };

const columns: { title: string; links: FooterLink[] }[] = [
  {
    title: "EXPLORAR",
    links: [
      { label: "Blog", href: "/blog/" },
      { label: "Destinos", href: "/destinos/" },
      { label: "Saindo da sua cidade", href: "/saindo-de/belem/" },
      { label: "Milhas e pontos", href: "/temas/milhas/" },
    ],
  },
  {
    title: "FERRAMENTAS",
    links: [
      { label: "Todas as ferramentas", href: "/ferramentas/" },
      { label: "Feeds RSS", href: "/#rss" },
    ],
  },
  {
    title: "O PROJETO",
    links: [
      { label: "Como o site é feito", href: "/bastidores/" },
      { label: "Código aberto", href: REPO_URL, file: true },
      { label: "Sobre", href: "/sobre/" },
      { label: "Sugerir uma pauta", href: "/sobre/#relato" },
    ],
  },
];

export function Footer() {
  return (
    <footer className="overflow-hidden bg-ink pt-[clamp(56px,7vw,96px)] pb-8 text-paper">
      <div className="mx-auto max-w-[1320px] px-[clamp(16px,3vw,40px)]">
        <div className="flex flex-wrap justify-between gap-10">
          <p className="serif m-0 max-w-[18ch] text-[clamp(30px,3vw,44px)] leading-[1.1]">
            Escrito por agentes.{" "}
            <em className="text-accent">Aprovado por gente</em>.
          </p>
          <div className="flex flex-wrap gap-[clamp(32px,6vw,96px)] text-[15px]">
            {columns.map((col) => (
              <div key={col.title} className="flex flex-col gap-1">
                <span className="mono mb-2 text-xs text-[#A9BBB7]">
                  {col.title}
                </span>
                {col.links.map((l) => {
                  const inner = <span className="u">{l.label}</span>;
                  const cls = "lnk py-2 text-paper hover:text-paper";
                  return l.file ? (
                    <a key={l.label} href={l.href} className={cls}>
                      {inner}
                    </a>
                  ) : (
                    <Link key={l.label} href={l.href} className={cls}>
                      {inner}
                    </Link>
                  );
                })}
              </div>
            ))}
          </div>
        </div>
        <img
          src={withBase("/marca/letsgo-claro.svg")}
          alt=""
          aria-hidden="true"
          width={703}
          height={299}
          className="mt-[clamp(48px,6vw,80px)] mb-6 h-auto w-[min(100%,760px)]"
        />
        <div className="flex flex-wrap justify-between gap-3 border-t border-paper/[.14] pt-6 text-[13px] text-[#A9BBB7]">
          <span>
            © 2026 letsGo · projeto de portfólio, código aberto (MIT).
          </span>
          <span>
            Sem afiliados, sem anúncios, sem cadastro. Fotos:{" "}
            <Link
              href="/sobre/#fotos"
              className="lnk text-paper hover:text-paper"
            >
              <span className="u">Unsplash</span>
            </Link>
            .
          </span>
        </div>
      </div>
    </footer>
  );
}
