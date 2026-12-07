// Fetches the sources cited in a PR's `## Números` table and keeps only the
// paragraphs with digits, so the checker agent reads little and only text.
// Defends against SSRF (URLs were written by an agent): http(s) only, no
// localhost or private/loopback/link-local IP literals, no credentials in the
// URL, redirects re-checked. Known limit: a hostname that resolves to a private
// IP (DNS rebinding) is not caught; acceptable because the CI runner has no
// internal network. Excerpts are web text chosen by the PR author, so they are
// fenced as { untrusted_source_text } and must never be treated as instructions.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { isIP } from "node:net";
import { fileURLToPath } from "node:url";
import { truncate, codePoints } from "../lib/text.ts";
import { Readability } from "@mozilla/readability";
import { parseHTML } from "linkedom";

export type SourceExcerpt = {
  url: string;
  status: "ok" | "failed";
  reason?: string;
  excerpt: { untrusted_source_text: string };
};
// `url` is the final URL after redirects (set by realGet).
export type Page = { status: number; type: string; text: string; url?: string };
export type GetPage = (url: string) => Promise<Page>;

export const MAX_BYTES = 2 * 1024 * 1024;
export const MAX_EXCERPT = 6000;
const TIMEOUT_MS = 15_000;
const MAX_REDIRECTS = 3;

function blockedV4(host: string): boolean {
  const [a, b, c] = host.split(".").map(Number);
  return (
    a === 0 ||
    a === 10 ||
    a === 127 ||
    (a === 100 && b >= 64 && b <= 127) ||
    (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 0 && c === 0) ||
    (a === 192 && b === 168) ||
    (a === 198 && (b === 18 || b === 19)) ||
    a >= 224
  );
}

// Expands a compressed IPv6 literal (as URL normalizes it) to 8 groups.
function groupsV6(host: string): number[] | undefined {
  let h = host;
  const tail = h.match(/:(\d+\.\d+\.\d+\.\d+)$/);
  if (tail) {
    const [a, b, c, d] = tail[1].split(".").map(Number);
    h =
      h.slice(0, -tail[1].length) +
      `${((a << 8) | b).toString(16)}:${((c << 8) | d).toString(16)}`;
  }
  const [head, rest, ...extra] = h.split("::");
  if (extra.length) return undefined;
  const left = head ? head.split(":") : [];
  const right = rest === undefined ? [] : rest ? rest.split(":") : [];
  const fill = rest === undefined ? 0 : 8 - left.length - right.length;
  if (fill < 0 || (rest === undefined && left.length !== 8)) return undefined;
  const all = [...left, ...Array<string>(fill).fill("0"), ...right];
  const nums = all.map((g) => parseInt(g, 16));
  return nums.length === 8 && nums.every((n) => !Number.isNaN(n))
    ? nums
    : undefined;
}

function blockedV6(host: string): boolean {
  const g = groupsV6(host);
  if (!g) return true; // unparseable: refuse
  const first96Zero = g.slice(0, 6).every((n) => n === 0);
  if (first96Zero) return true; // ::, ::1, IPv4-compatible
  if (g.slice(0, 5).every((n) => n === 0) && g[5] === 0xffff) {
    // IPv4-mapped: judge the embedded address
    return blockedV4(`${g[6] >> 8}.${g[6] & 255}.${g[7] >> 8}.${g[7] & 255}`);
  }
  if (g[0] === 0x64 && g[1] === 0xff9b && g.slice(2, 6).every((n) => n === 0))
    return true; // NAT64 64:ff9b::/96
  if (g[0] === 0x2002) return true; // 6to4
  if ((g[0] & 0xfe00) === 0xfc00) return true; // fc00::/7
  if ((g[0] & 0xffc0) === 0xfe80) return true; // fe80::/10
  if ((g[0] & 0xffc0) === 0xfec0) return true; // fec0::/10
  if ((g[0] & 0xff00) === 0xff00) return true; // multicast
  return false;
}

export function isBlockedUrl(raw: string): boolean {
  let u: URL;
  try {
    u = new URL(raw);
  } catch {
    return true;
  }
  if (u.protocol !== "http:" && u.protocol !== "https:") return true;
  if (u.username || u.password) return true;
  // "localhost." resolves like "localhost": drop trailing dots first.
  const host = u.hostname
    .replace(/^\[|\]$/g, "")
    .toLowerCase()
    .replace(/\.+$/, "");
  if (!host) return true;
  if (host === "localhost" || host.endsWith(".localhost")) return true;
  if (host.endsWith(".local") || host.endsWith(".internal")) return true;
  const family = isIP(host);
  if (family === 4) return blockedV4(host);
  if (family === 6) return blockedV6(host);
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
        return { status: res.status, type, text: "", url: current };
      }
      if (!/html/i.test(type)) {
        // PDF or other: reject without downloading the body.
        await res.body?.cancel();
        return { status: res.status, type, text: "", url: current };
      }
      return {
        status: res.status,
        type,
        text: await readCapped(res),
        url: current,
      };
    }
    throw new Error("too many redirects");
  } finally {
    clearTimeout(timer);
  }
};

const MIN_QUOTE = 8;
const QUOTE_PREFIX = 60;

// Same shape on both sides: NFC, straight quotes, one space, lower case, no
// final period.
function normalize(text: string): string {
  return text
    .normalize("NFC")
    .replace(/[\u201c\u201d\u00ab\u00bb]/g, '"')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase()
    .replace(/^"+|"+$/g, "") // quotes wrapping the whole text
    .replace(/\.$/, "");
}

function excerptOf(htmlText: string, quotes: string[] = []): string {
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
  // A quote under MIN_QUOTE characters would match almost anything: skip it.
  const needles = quotes
    .map(normalize)
    .filter((q) => q.length >= MIN_QUOTE)
    .flatMap((q) => [q, q.slice(0, QUOTE_PREFIX)]);
  const paras = Array.from(root.querySelectorAll("p")).map((p) =>
    (p.textContent ?? "").replace(/\s+/g, " ").trim(),
  );
  const matched = paras.filter((t) => {
    const n = normalize(t);
    return needles.some((q) => n.includes(q));
  });
  const digits = paras.filter((t) => /\d/.test(t) && !matched.includes(t));
  const out: string[] = [];
  for (const text of [...matched, ...digits]) {
    if (!text) continue;
    const room =
      MAX_EXCERPT - codePoints(out.join("\n")) - (out.length ? 1 : 0);
    if (room <= 0) break;
    out.push(truncate(text, room));
  }
  return out.join("\n");
}

const fail = (url: string, reason: string): SourceExcerpt => ({
  url,
  status: "failed",
  reason,
  excerpt: { untrusted_source_text: "" },
});

async function one(
  url: string,
  get: GetPage,
  quotes?: string[],
): Promise<SourceExcerpt> {
  if (isBlockedUrl(url)) return fail(url, "blocked url");
  try {
    const page = await get(url);
    if (page.status < 200 || page.status > 299) {
      return fail(url, `HTTP ${page.status}`);
    }
    const type = page.type.toLowerCase();
    if (type.includes("pdf")) return fail(url, "pdf");
    if (!type.includes("html")) return fail(url, "unsupported type");
    return {
      url,
      status: "ok",
      excerpt: { untrusted_source_text: excerptOf(page.text, quotes) },
    };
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
  quotesByUrl?: Map<string, string[]>,
): Promise<SourceExcerpt[]> {
  const out: SourceExcerpt[] = [];
  for (const url of urls) out.push(await one(url, get, quotesByUrl?.get(url)));
  return out;
}

export const MAX_URLS = 30;

function cleanUrl(raw: string): string {
  let u = raw;
  for (;;) {
    const last = u.slice(-1);
    if (last === "." || last === "," || last === ";") u = u.slice(0, -1);
    else if (last === ")" && u.split(")").length > u.split("(").length)
      u = u.slice(0, -1);
    else return u;
  }
}

const URL_RE = /https?:\/\/[^\s|<>\][]+/;
const DEF_RE =
  /^\s*(?:-\s+)?([A-Za-z][\w.-]{0,30})\s*[=:]\s*(https?:\/\/\S+)\s*$/;

function cells(line: string): string[] {
  const inner = line
    .trim()
    .replace(/^\|/, "")
    .replace(/(?<!\\)\|$/, "");
  return inner.split(/(?<!\\)\|/).map((c) => c.replace(/\\\|/g, "|").trim());
}

const isSeparator = (line: string | undefined): boolean =>
  line !== undefined &&
  line.trim().startsWith("|") &&
  cells(line).every((c) => /^:?-+:?$/.test(c));

function quotesOf(rawCell: string): string[] {
  // Cap the cell: the curly-quote regex is quadratic on unmatched “.
  const cell = rawCell.slice(0, 2000);
  const found = [...cell.matchAll(/"([^"]*)"|\u201c([^\u201d]*)\u201d/g)]
    .map((m) => (m[1] ?? m[2]).trim())
    .filter(Boolean);
  if (found.length) return found;
  return cell ? [cell] : [];
}

/** The `## Números` section: alias definitions and one entry per table row. */
function numerosSection(prBody: string): {
  defs: Map<string, string>;
  rows: { url: string; quotes: string[] }[];
  tableUrls: string[];
} {
  const lines = prBody.normalize("NFC").split(/\r?\n/);
  const start = lines.findIndex((l) => /^##\s+Números\b/.test(l.trim()));
  const defs = new Map<string, string>();
  if (start < 0) return { defs, rows: [], tableUrls: [] };
  const body: string[] = [];
  for (const line of lines.slice(start + 1)) {
    if (/^#{1,6}\s/.test(line.trim())) break;
    body.push(line);
  }
  const table: { urls: string[]; source: string; quotes: string[] | null }[] =
    [];
  body.forEach((line, i) => {
    if (!line.trim().startsWith("|")) {
      const m = DEF_RE.exec(line);
      if (m) defs.set(m[1], cleanUrl(m[2]));
      return;
    }
    // Every URL on a table line counts as a source to fetch, as before.
    const text = line.replace(/\\\|/g, "|");
    const urls = [...text.matchAll(new RegExp(URL_RE, "g"))].map((m) =>
      cleanUrl(m[0]),
    );
    const isRow = !(isSeparator(line) || isSeparator(body[i + 1]));
    const c = cells(line);
    table.push({
      urls,
      source: c[1] ?? "",
      quotes: isRow ? quotesOf(c[2] ?? "") : null,
    });
  });
  const rows: { url: string; quotes: string[] }[] = [];
  const tableUrls: string[] = [];
  for (const t of table) {
    tableUrls.push(...t.urls.filter(Boolean));
    if (!t.quotes) continue;
    const m = URL_RE.exec(t.source);
    const url = m ? cleanUrl(m[0]) : defs.get(t.source);
    if (!url) continue;
    rows.push({ url, quotes: t.quotes });
    tableUrls.push(url);
  }
  return { defs, rows, tableUrls };
}

/** One entry per `## Números` row whose source (URL or alias) resolves. */
export function parseNumerosRows(
  prBody: string,
): { url: string; quotes: string[] }[] {
  return numerosSection(prBody).rows;
}

/** URLs from the PR body's `## Números` section, deduplicated, in order. */
export function parseNumerosUrls(prBody: string): string[] {
  const { defs, tableUrls } = numerosSection(prBody);
  const urls: string[] = [];
  for (const url of [...tableUrls, ...defs.values()]) {
    if (!urls.includes(url)) urls.push(url);
  }
  return urls.slice(0, MAX_URLS);
}

/** Quotes per URL: rows sharing a URL are concatenated, without duplicates. */
export function quotesByUrl(
  rows: { url: string; quotes: string[] }[],
): Map<string, string[]> {
  const map = new Map<string, string[]>();
  for (const { url, quotes } of rows) {
    const list = map.get(url) ?? [];
    for (const q of quotes) if (!list.includes(q)) list.push(q);
    map.set(url, list);
  }
  return map;
}

// The URLs to fetch. `--file <path>`: the PR body, and only the URLs in its
// `## Números` table (no table, nothing to fetch). Otherwise the args, keeping
// only http(s) URLs, so no other text ends up in a `url` field.
export function sourceUrls(
  args: string[],
  readFile: (path: string) => string,
): string[] {
  if (args[0] === "--file") return parseNumerosUrls(readFile(args[1]));
  return args
    .map((a) => a.trim())
    .filter((a) => /^https?:\/\/\S+$/i.test(a))
    .slice(0, MAX_URLS);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const urls = sourceUrls(process.argv.slice(2), (path) =>
    readFileSync(path, "utf8"),
  );
  const [flag, file] = process.argv.slice(2);
  const quotes =
    flag === "--file"
      ? quotesByUrl(parseNumerosRows(readFileSync(file, "utf8")))
      : undefined;
  const results = await fetchSources(urls, realGet, quotes);
  mkdirSync(".agent", { recursive: true });
  writeFileSync(".agent/sources.json", `${JSON.stringify(results, null, 2)}\n`);
  const ok = results.filter((r) => r.status === "ok").length;
  console.log(`Wrote .agent/sources.json (${ok}/${results.length} ok).`);
}
