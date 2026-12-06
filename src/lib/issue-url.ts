import { REPO_URL } from "./site";

export type SuggestionKind = "pauta" | "correcao";

// Pre-filled GitHub issue-form URL. Nothing is sent anywhere by the site: the
// reader opens the URL and submits the issue with their own GitHub account.
export function suggestionIssueUrl(
  kind: SuggestionKind,
  fields: { a: string; b: string },
): string {
  const pauta = kind === "pauta";
  const title = `${pauta ? "Pauta" : "Correção"}: ${fields.a.trim()}`;
  const lines = pauta
    ? [`Pergunta: ${fields.a.trim()}`, `Fonte: ${fields.b.trim()}`]
    : [`Página: ${fields.a.trim()}`, `O que está errado: ${fields.b.trim()}`];
  const query = [
    "template=sugestao.yml",
    "labels=sugestao-leitor",
    `title=${encodeURIComponent(title)}`,
    `body=${encodeURIComponent(lines.join("\n"))}`,
  ].join("&");
  return `${REPO_URL}/issues/new?${query}`;
}
