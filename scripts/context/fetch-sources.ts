// Fetches the sources cited in a PR's `## Números` table and keeps only the
// paragraphs with digits, so the checker agent reads little and only text.
// Defends against SSRF (URLs were written by an agent): http(s) only, no
// localhost or private/loopback/link-local IP literals, redirects re-checked.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { isIP } from "node:net";
import { fileURLToPath } from "node:url";
import { Readability } from "@mozilla/readability";
import { parseHTML } from "linkedom";

export type SourceExcerpt = {
  url: string;
  status: "ok" | "failed";
  reason?: string;
  excerpt: string;
};
export type Page = { status: number; type: string; text: string };
export type GetPage = (url: string) => Promise<Page>;

export const MAX_BYTES = 2 * 1024 * 1024;
export const MAX_EXCERPT = 3000;
const TIMEOUT_MS = 15_000;
const MAX_REDIRECTS = 3;

export function isBlockedUrl(raw: string): boolean {
  let u: URL;
  try {
    u = new URL(raw);
  } catch {
    return true;
  }
  if (u.protocol !== "http:" && u.protocol !== "https:") return true;
  const host = u.hostname.replace(/^\[|\]$/g, "").toLowerCase();
  if (host === "localhost" || host.endsWith(".localhost")) return true;
  if (host.endsWith(".local") || host.endsWith(".internal")) return true;
  const family = isIP(host);
  if (family === 4) {
    const [a, b] = host.split(".").map(Number);
    return (
      a === 0 ||
      a === 10 ||
      a === 127 ||
      (a === 100 && b >= 64 && b <= 127) ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) ||
      a >= 224
    );
  }
  if (family === 6) {
    if (host === "::" || host === "::1") return true;
    if (/^f[cd]/.test(host) || /^fe[89ab]/.test(host)) return true;
    const mapped = host.match(/^::ffff:(.+)$/);
    if (mapped) {
      const v4 = mapped[1];
      if (v4.includes(".")) return isBlockedUrl(`http://${v4}/`);
      return true; // hex-form mapped addresses: refuse
    }
  }
  return false;
}

/** Reads a response body, failing with "too large" above MAX_BYTES. */
export async function readCapped(res: Response): Promise<string> {
  const declared = Number(res.headers.get("content-length"));
  if (declared > MAX_BYTES) throw new Error("too large");
  if (!res.body) return "";
  const reader = res.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > MAX_BYTES) {
      await reader.cancel();
      throw new Error("too large");
    }
    chunks.push(value);
  }
  return Buffer.concat(chunks).toString("utf8");
}

export const realGet: GetPage = async (url) => {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    let current = url;
    for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
      if (isBlockedUrl(current)) throw new Error("blocked url");
      const res = await fetch(current, {
        redirect: "manual",
        signal: controller.signal,
        headers: {
          accept: "text/html,application/xhtml+xml",
          "user-agent": "letsgo-checker/1.0",
        },
      });
      const location = res.headers.get("location");
      if (res.status >= 300 && res.status < 400 && location) {
        current = new URL(location, current).href;
        await res.body?.cancel();
        continue;
      }
      const type = res.headers.get("content-type") ?? "";
      if (!res.ok) {
        await res.body?.cancel();
        return { status: res.status, type, text: "" };
      }
      return { status: res.status, type, text: await readCapped(res) };
    }
    throw new Error("too many redirects");
  } finally {
    clearTimeout(timer);
  }
};

function excerptOf(htmlText: string): string {
  const { document } = parseHTML(htmlText);
  let root: ParentNode = document;
  try {
    // Readability mutates the document, so give it a clone.
    const article = new Readability(
      parseHTML(htmlText).document as unknown as Document,
      { charThreshold: 0 },
    ).parse();
    if (article?.content) {
      root = parseHTML(`<html><body>${article.content}</body></html>`).document;
    }
  } catch {
    // fall back to the whole document
  }
  const out: string[] = [];
  for (const p of Array.from(root.querySelectorAll("p"))) {
    const text = (p.textContent ?? "").replace(/\s+/g, " ").trim();
    if (!/\d/.test(text)) continue;
    const room = MAX_EXCERPT - out.join("\n").length - (out.length ? 1 : 0);
    if (room <= 0) break;
    out.push(text.slice(0, room));
  }
  return out.join("\n");
}

const fail = (url: string, reason: string): SourceExcerpt => ({
  url,
  status: "failed",
  reason,
  excerpt: "",
});

async function one(url: string, get: GetPage): Promise<SourceExcerpt> {
  if (isBlockedUrl(url)) return fail(url, "blocked url");
  try {
    const page = await get(url);
    if (page.status < 200 || page.status > 299) {
      return fail(url, `HTTP ${page.status}`);
    }
    const type = page.type.toLowerCase();
    if (type.includes("pdf")) return fail(url, "pdf");
    if (!type.includes("html")) return fail(url, "unsupported type");
    return { url, status: "ok", excerpt: excerptOf(page.text) };
  } catch (error) {
    const message = (error as Error).message;
    if (message === "too large" || message === "blocked url") {
      return fail(url, message);
    }
    return fail(url, "fetch error");
  }
}

/** Never throws: each bad source becomes a failed entry. */
export async function fetchSources(
  urls: string[],
  get: GetPage,
): Promise<SourceExcerpt[]> {
  const out: SourceExcerpt[] = [];
  for (const url of urls) out.push(await one(url, get));
  return out;
}

/** URLs from the PR body's `## Números` table, deduplicated, in order. */
export function parseNumerosUrls(prBody: string): string[] {
  const lines = prBody.split(/\r?\n/);
  const start = lines.findIndex((l) => /^##\s+Números\s*$/.test(l.trim()));
  if (start < 0) return [];
  const urls: string[] = [];
  for (const line of lines.slice(start + 1)) {
    if (/^#{1,6}\s/.test(line.trim())) break;
    if (!line.trim().startsWith("|")) continue;
    for (const m of line.matchAll(/https?:\/\/[^\s|)<>\]]+/g)) {
      if (!urls.includes(m[0])) urls.push(m[0]);
    }
  }
  return urls;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  // Args are URLs, or `--file <path>` with a PR body (table) or one URL per line.
  const args = process.argv.slice(2);
  let urls: string[];
  if (args[0] === "--file") {
    const text = readFileSync(args[1], "utf8");
    const fromTable = parseNumerosUrls(text);
    urls = fromTable.length
      ? fromTable
      : text
          .split(/\r?\n/)
          .map((l) => l.trim())
          .filter(Boolean);
  } else {
    urls = args;
  }
  const results = await fetchSources(urls, realGet);
  mkdirSync(".agent", { recursive: true });
  writeFileSync(".agent/sources.json", `${JSON.stringify(results, null, 2)}\n`);
  const ok = results.filter((r) => r.status === "ok").length;
  console.log(`Wrote .agent/sources.json (${ok}/${results.length} ok).`);
}
