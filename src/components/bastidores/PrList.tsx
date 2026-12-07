import type { PullRequest } from "@/lib/github";
import { REPO_URL } from "@/lib/site";

const ICON: Record<PullRequest["state"], { bg: string; path: string }> = {
  open: {
    bg: "bg-sea",
    path: "M6 3v12M6 21a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM18 21a3 3 0 1 0 0-6M18 15V8a3 3 0 0 0-3-3h-4",
  },
  merged: {
    bg: "bg-[#6B4FA0]",
    path: "M6 3v18M18 15a3 3 0 1 0 0 6 3 3 0 0 0 0-6M6 8a9 9 0 0 0 9 9",
  },
  closed: { bg: "bg-[#B5452B]", path: "M6 6l12 12M18 6 6 18" },
};

const STATE = { open: "aberto", merged: "mesclado", closed: "fechado" };

// The list comes from the GitHub API at build time. Titles are untrusted:
// they are rendered as plain text, never as HTML.
export function PrList({ prs }: { prs: PullRequest[] }) {
  if (prs.length === 0) {
    return (
      <p className="rounded-[28px] bg-white p-6 text-base leading-normal text-muted">
        Não deu para carregar o histórico agora. Veja os pull requests direto{" "}
        <a
          href={`${REPO_URL}/pulls?q=is%3Apr`}
          className="font-semibold text-sea"
        >
          <span className="u">no GitHub</span>
        </a>
        .
      </p>
    );
  }
  return (
    <ul className="overflow-hidden rounded-[28px] bg-white">
      {prs.map((p, i) => (
        <li
          key={p.number}
          className={`flex flex-wrap items-center gap-x-[18px] gap-y-3 px-6 py-[18px] ${i ? "border-t border-ink/10" : ""}`}
        >
          <span
            className={`flex size-7 flex-none items-center justify-center rounded-full ${ICON[p.state].bg}`}
          >
            <svg
              width="14"
              height="14"
              viewBox="0 0 24 24"
              fill="none"
              stroke="#F5F2EC"
              strokeWidth="2.6"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d={ICON[p.state].path} />
            </svg>
          </span>
          <span className="mono text-[13px] text-muted">#{p.number}</span>
          <span className="min-w-0 flex-[1_1_280px] text-base font-semibold">
            {p.url ? (
              <a href={p.url} target="_blank" rel="noopener noreferrer">
                {p.title}
              </a>
            ) : (
              p.title
            )}
          </span>
          <span className="mono text-xs text-muted">
            {p.author} · {STATE[p.state]}
          </span>
        </li>
      ))}
    </ul>
  );
}
