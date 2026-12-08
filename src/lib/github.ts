// Build-time reads of the public repository, for the Bastidores page.
// Server-only. Every function returns an empty value on any failure (network,
// rate limit, odd payload), so local and CI builds never fail on GitHub.
// Titles are untrusted text: render them as plain React text only. Links are
// kept only when they point into this repository.
import { REPO_URL } from "./site";

const API = "https://api.github.com/repos/whaletalent/letsgo";
const SEARCH = "https://api.github.com/search/issues";
const TIMEOUT_MS = 10_000;

type Init = { headers: Record<string, string>; signal: AbortSignal };
type Reply = { ok: boolean; status: number; json(): Promise<unknown> };
export type Fetcher = (url: string, init: Init) => Promise<Reply>;

const defaultFetch: Fetcher = (url, init) => fetch(url, init);

export type PullRequest = {
  number: number;
  title: string;
  state: "open" | "merged" | "closed";
  author: "letsgo-blog-bot" | "whaletalent" | "bot" | "leitor";
  url: string;
};
export type Pitch = { number: number; title: string; url: string };
export type RepoCounts = {
  pitches: number;
  inReview: number;
  published: number;
};

const offline = () => process.env.LETSGO_OFFLINE === "1";

async function getJson(
  url: string,
  fetcher: Fetcher,
  token: string | undefined,
): Promise<unknown> {
  const headers: Record<string, string> = {
    Accept: "application/vnd.github+json",
    "X-GitHub-Api-Version": "2022-11-28",
  };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetcher(url, {
    headers,
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!res.ok) throw new Error(`GitHub answered ${res.status}`);
  return res.json();
}

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj =>
  typeof v === "object" && v !== null && !Array.isArray(v);

const REPO_LINK = new RegExp(
  `^${REPO_URL.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&")}/(pull|issues)/\\d+$`,
);

function link(value: unknown, kind: "pull" | "issues", number: number) {
  if (typeof value !== "string" || !REPO_LINK.test(value)) return "";
  return value.endsWith(`/${kind}/${number}`) ? value : "";
}

function title(value: unknown): string {
  // eslint-disable-next-line no-control-regex
  const clean = String(value ?? "").replace(/[\u0000-\u001f\u007f]+/g, " ");
  return clean.trim().slice(0, 200);
}

function author(user: unknown): PullRequest["author"] {
  const login = isObj(user) ? user.login : undefined;
  // The App's login. A user account called "letsgo-blog-bot" is not the App.
  if (login === "letsgo-blog-bot[bot]") return "letsgo-blog-bot";
  if (login === "whaletalent") return "whaletalent";
  // Other bots (Dependabot and the like): never show their login.
  if (
    (typeof login === "string" && login.endsWith("[bot]")) ||
    (isObj(user) && user.type === "Bot")
  )
    return "bot";
  return "leitor";
}

/** The 10 latest pull requests, newest first. `[]` on any error. */
export async function getRecentPRs(
  fetchJson: Fetcher = defaultFetch,
  token: string | undefined = process.env.GITHUB_TOKEN,
): Promise<PullRequest[]> {
  if (offline()) return [];
  try {
    const data = await getJson(
      `${API}/pulls?state=all&sort=created&direction=desc&per_page=10`,
      fetchJson,
      token || undefined,
    );
    if (!Array.isArray(data)) return [];
    const out: PullRequest[] = [];
    for (const p of data) {
      if (!isObj(p) || !Number.isInteger(p.number)) continue;
      const number = p.number as number;
      const state =
        p.state === "open" ? "open" : p.merged_at ? "merged" : "closed";
      out.push({
        number,
        title: title(p.title),
        state,
        author: author(p.user),
        url: link(p.html_url, "pull", number),
      });
    }
    return out.slice(0, 10);
  } catch {
    return [];
  }
}

/** Up to 5 open `pauta-proposta` issues, newest first. `[]` on any error. */
export async function getOpenPitches(
  fetchJson: Fetcher = defaultFetch,
  token: string | undefined = process.env.GITHUB_TOKEN,
): Promise<Pitch[]> {
  if (offline()) return [];
  try {
    const data = await getJson(
      `${API}/issues?labels=pauta-proposta&state=open&per_page=30`,
      fetchJson,
      token || undefined,
    );
    if (!Array.isArray(data)) return [];
    const out: Pitch[] = [];
    for (const i of data) {
      // The issues endpoint also lists pull requests.
      if (!isObj(i) || "pull_request" in i || !Number.isInteger(i.number))
        continue;
      const number = i.number as number;
      const t = title(i.title);
      if (t)
        out.push({ number, title: t, url: link(i.html_url, "issues", number) });
    }
    return out.slice(0, 5);
  } catch {
    return [];
  }
}

async function count(
  query: string,
  fetchJson: Fetcher,
  token: string | undefined,
): Promise<number> {
  const data = await getJson(
    `${SEARCH}?q=${encodeURIComponent(`repo:whaletalent/letsgo ${query}`)}&per_page=1`,
    fetchJson,
    token,
  );
  const n = isObj(data) ? data.total_count : undefined;
  return typeof n === "number" && Number.isFinite(n) && n >= 0
    ? Math.floor(n)
    : 0;
}

/**
 * Pitches waiting (open `pauta-proposta` issues), PRs in review (open) and
 * published (merged PRs). Zeros on any error.
 */
export async function getRepoCounts(
  fetchJson: Fetcher = defaultFetch,
  token: string | undefined = process.env.GITHUB_TOKEN,
): Promise<RepoCounts> {
  const zero = { pitches: 0, inReview: 0, published: 0 };
  if (offline()) return zero;
  try {
    const t = token || undefined;
    const [pitches, inReview, published] = await Promise.all([
      count("is:issue is:open label:pauta-proposta", fetchJson, t),
      count("is:pr is:open", fetchJson, t),
      count("is:pr is:merged", fetchJson, t),
    ]);
    return { pitches, inReview, published };
  } catch {
    return zero;
  }
}
