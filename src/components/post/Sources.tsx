import { formatDate } from "@/lib/format";

export function Sources({
  sources,
}: {
  sources: { label: string; url: string; checkedAt: string }[];
}) {
  return (
    <section className="mt-10">
      <h2 className="mono mb-3 text-xs uppercase text-muted">Fontes</h2>
      <ol className="list-decimal space-y-2 pl-6 text-[15px] leading-relaxed">
        {sources.map((s) => (
          <li key={s.url}>
            <a
              href={s.url}
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-sea underline"
            >
              {s.label}
            </a>{" "}
            <span className="text-muted">
              · conferido em {formatDate(s.checkedAt)}
            </span>
          </li>
        ))}
      </ol>
    </section>
  );
}
