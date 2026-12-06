import type { Term } from "@/lib/data";
import { formatDate } from "@/lib/format";

export function Glossary({ terms }: { terms: readonly Term[] }) {
  return (
    <dl className="grid gap-x-10 gap-y-8 md:grid-cols-2">
      {terms.map((t) => (
        <div
          key={t.term}
          className="flex flex-col gap-2 border-t border-ink/15 pt-5"
        >
          <dt className="serif text-[30px] leading-none">{t.term}</dt>
          <dd className="text-[16px] leading-relaxed">{t.definition}</dd>
          <dd className="mono text-xs text-muted">
            <a href={t.source} className="lnk" rel="noopener">
              <span className="u">Fonte</span>
            </a>{" "}
            · consultada em {formatDate(t.checkedAt)}
          </dd>
        </div>
      ))}
    </dl>
  );
}
