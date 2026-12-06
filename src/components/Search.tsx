"use client";

import { useEffect, useState } from "react";
import { withBase } from "@/lib/format";

type Result = { url: string; title: string; excerpt: string };
type Pagefind = {
  search: (q: string) => Promise<{
    results: {
      data: () => Promise<{
        url: string;
        excerpt: string;
        meta: { title?: string };
      }>;
    }[];
  }>;
};
type State = "idle" | "loading" | "ready" | "unavailable";

let pagefind: Promise<Pagefind> | undefined;
function loadPagefind(): Promise<Pagefind> {
  // The index only exists in the published build (`pagefind --site out`), so
  // the module is imported at runtime instead of bundled.
  pagefind ??= import(
    /* webpackIgnore: true */ withBase("/pagefind/pagefind.js")
  ) as Promise<Pagefind>;
  return pagefind;
}

// Page paths in the index are relative to the site root; add the base path.
function link(url: string): string {
  const base = process.env.NEXT_PUBLIC_BASE_PATH ?? "";
  return base !== "" && url.startsWith(`${base}/`) ? url : withBase(url);
}

// Full-text results from the Pagefind index, for the query typed in the blog
// search box. Only article bodies are indexed.
export function Search({ query }: { query: string }) {
  const q = query.trim();
  const [state, setState] = useState<State>("idle");
  const [results, setResults] = useState<Result[]>([]);

  useEffect(() => {
    if (q === "") return;
    let live = true;
    // Drop stale results as soon as the query changes.
    setResults([]);
    setState("loading");
    const timer = setTimeout(async () => {
      try {
        const pf = await loadPagefind();
        const found = await pf.search(q);
        const data = await Promise.all(
          found.results.slice(0, 6).map((r) => r.data()),
        );
        if (!live) return;
        setResults(
          data.map((d) => ({
            url: link(d.url),
            title: d.meta.title ?? d.url,
            excerpt: d.excerpt,
          })),
        );
        setState("ready");
      } catch {
        pagefind = undefined;
        if (live) setState("unavailable");
      }
    }, 250);
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [q]);

  if (q === "" || state === "idle") return null;
  return (
    <div
      aria-live="polite"
      className="rounded-3xl bg-white p-5 text-[15px] text-muted"
    >
      {state === "unavailable" && <p>Busca disponível no site publicado</p>}
      {state === "loading" && <p>Buscando…</p>}
      {state === "ready" && results.length === 0 && (
        <p>Nenhum texto menciona “{q}”.</p>
      )}
      {state === "ready" && results.length > 0 && (
        <>
          <p className="mono mb-3 text-xs uppercase">Dentro dos textos</p>
          <ul className="flex flex-col gap-3">
            {results.map((r) => (
              <li key={r.url}>
                <a href={r.url} className="font-semibold text-ink">
                  {r.title}
                </a>
                {/* First-party content: Pagefind escapes text and emits only <mark>. */}
                <p
                  className="mt-1 [&_mark]:bg-sun/40 [&_mark]:text-ink"
                  dangerouslySetInnerHTML={{ __html: r.excerpt }}
                />
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
