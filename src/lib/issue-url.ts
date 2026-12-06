import { REPO_URL } from "./site";

export type SuggestionKind = "pauta" | "correcao";

// Pre-filled GitHub issue-form URL. Nothing is sent anywhere by the site: the
// reader opens the URL and submits the issue with their own GitHub account.
export function suggestionIssueUrl(
  kind: SuggestionKind,
  fields: { a: string; b: string },
): string {
  const pauta = kind === "pauta";
  const a = fields.a.trim();
  const b = fields.b.trim();
  // GitHub ignores `body` for issue forms: only title, labels and the field
  // ids from sugestao.yml (tipo, pergunta, fonte) prefill. `tipo` must equal
  // the dropdown option text exactly. For a correction, the page and the error
  // share `pergunta` and the optional link goes in `fonte`.
  const query = [
    ["template", "sugestao.yml"],
    ["labels", "sugestao-leitor"],
    ["title", `${pauta ? "Pauta" : "Correção"}: ${a}`],
    ["tipo", pauta ? "pauta" : "correção"],
    ["pergunta", pauta ? a : `Página: ${a}\nO que está errado: ${b}`],
    ["fonte", pauta ? b : ""],
  ]
    .map(([k, v]) => `${k}=${encodeURIComponent(v)}`)
    .join("&");
  return `${REPO_URL}/issues/new?${query}`;
}
