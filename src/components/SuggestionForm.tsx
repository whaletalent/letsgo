"use client";

import { useState, type FormEvent } from "react";
import { suggestionIssueUrl, type SuggestionKind } from "@/lib/issue-url";

const COPY = {
  pauta: {
    heading: "Sugira uma pauta.",
    a: ["A pergunta", "Dá para ir a Santiago com 30 mil milhas?"],
    b: ["Fonte, se tiver", "link da tabela do programa"],
  },
  correcao: {
    heading: "Aponte uma correção.",
    a: ["Página", "/blog/guia-jericoacoara/"],
    b: ["O que está errado", "o preço do transfer mudou"],
  },
} as const;

const KINDS: [SuggestionKind, string][] = [
  ["pauta", "Pauta"],
  ["correcao", "Correção"],
];

const FIELD =
  "h-[52px] rounded-[14px] border border-ink/15 bg-paper px-4 text-base text-ink outline-none focus-visible:ring-2 focus-visible:ring-sea";

// Opens a pre-filled GitHub issue form in a new tab. Nothing is posted by the
// site and nothing the reader types is stored.
export function SuggestionForm() {
  const [kind, setKind] = useState<SuggestionKind>("pauta");
  // The issue URL once submitted, and whether the browser blocked the new tab.
  const [opened, setOpened] = useState<{ url: string; blocked: boolean }>();
  const copy = COPY[kind];

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const url = suggestionIssueUrl(kind, {
      a: String(data.get("a") ?? ""),
      b: String(data.get("b") ?? ""),
    });
    // No "noopener" feature: with it window.open always returns null, and null
    // must mean "blocked" here. The opener is cut by hand instead.
    const tab = window.open(url, "_blank");
    if (tab) tab.opener = null;
    setOpened({ url, blocked: tab === null });
  }

  return (
    <div className="flex flex-col gap-7">
      <div className="flex flex-wrap items-end justify-between gap-5">
        <div>
          <p className="mono mb-3.5 text-xs uppercase text-muted">
            Leitores entram pelo GitHub
          </p>
          <h2 className="serif text-[clamp(40px,5vw,72px)] leading-[0.95]">
            {copy.heading}
          </h2>
        </div>
        <div
          role="group"
          aria-label="Tipo de sugestão"
          className="flex rounded-full bg-sand p-1"
        >
          {KINDS.map(([id, label]) => (
            <button
              key={id}
              type="button"
              aria-pressed={kind === id}
              onClick={() => setKind(id)}
              className={`h-10 rounded-full px-4 text-sm font-semibold ${
                kind === id ? "bg-white text-ink" : "text-muted"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>
      <form onSubmit={onSubmit} className="flex flex-col gap-5">
        <div className="grid grid-cols-[repeat(auto-fit,minmax(240px,1fr))] gap-3.5">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="r-a" className="text-sm font-semibold">
              {copy.a[0]}
            </label>
            <input
              id="r-a"
              name="a"
              required
              placeholder={copy.a[1]}
              className={FIELD}
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="r-b" className="text-sm font-semibold">
              {copy.b[0]}
            </label>
            <input
              id="r-b"
              name="b"
              placeholder={copy.b[1]}
              className={FIELD}
            />
          </div>
        </div>
        <div className="flex items-start gap-3.5 rounded-[22px] bg-paper px-6 py-5 text-[15px] leading-normal text-muted">
          <svg
            width="22"
            height="22"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            aria-hidden="true"
            className="mt-px flex-none text-ink"
          >
            <path d="M12 3 4 6v6c0 4.5 3.4 8.4 8 9 4.6-.6 8-4.5 8-9V6z" />
            <path d="M12 9v4M12 16v.01" />
          </svg>
          <span>
            <b className="text-ink">Sem upload de comprovante.</b> O repositório
            é público, então tudo que você escrever aqui fica visível. Não cole
            nome, CPF, localizador nem print.
          </span>
        </div>
        <label className="flex cursor-pointer items-start gap-3 text-[15px] leading-normal text-muted">
          <input
            type="checkbox"
            required
            className="mt-0.5 size-5 accent-ink"
          />
          Entendi que a sugestão vira uma issue pública no GitHub, aberta com a
          minha conta.
        </label>
        <button
          type="submit"
          className="btn h-14 self-start rounded-full bg-ink px-7 text-base font-semibold text-paper hover:text-paper"
        >
          Abrir issue no GitHub
        </button>
        <p role="status" className="text-[15px] text-muted">
          {opened && !opened.blocked && (
            <>
              O GitHub abriu em outra aba com o texto pronto. Falta só enviar
              por lá.
            </>
          )}
          {opened?.blocked && (
            <>
              O navegador bloqueou a nova aba.{" "}
              <a
                href={opened.url}
                target="_blank"
                rel="noopener noreferrer"
                className="font-semibold text-sea underline"
              >
                Abra a issue no GitHub por este link
              </a>
              : o texto já vai preenchido.
            </>
          )}
        </p>
      </form>
    </div>
  );
}
