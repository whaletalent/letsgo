"use client";

import Link from "next/link";
import { useState } from "react";
import { Chip } from "@/components/Chip";
import { PERSONAS, TOOLS, type Persona, type Tool } from "./tools";

function Icon({ path }: { path: string }) {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={path} />
    </svg>
  );
}

function Card({ tool }: { tool: Tool }) {
  const body = (
    <>
      <span
        aria-hidden="true"
        className="flex size-11 items-center justify-center rounded-full bg-mint"
      >
        <Icon path={tool.icon} />
      </span>
      <div className="flex flex-col gap-2">
        <h3 className="text-[22px] leading-tight font-semibold tracking-[-0.01em]">
          {tool.name}
        </h3>
        <span className="text-[15px] leading-relaxed text-muted">
          {tool.desc}
        </span>
        {tool.href === null ? (
          <span className="mono text-xs text-muted uppercase">em breve</span>
        ) : null}
      </div>
    </>
  );
  const cls =
    "flex min-h-[220px] w-full flex-col justify-between gap-9 rounded-[28px] p-[26px]";
  return tool.href === null ? (
    <div className={`${cls} bg-sand/60`}>{body}</div>
  ) : (
    <Link href={tool.href} className={`${cls} card bg-white text-ink`}>
      {body}
    </Link>
  );
}

export function ToolGrid() {
  const [persona, setPersona] = useState<(typeof PERSONAS)[number]>("Todos");
  const shown = TOOLS.filter(
    (t) => persona === "Todos" || t.personas.includes(persona as Persona),
  );
  return (
    <>
      <div className="flex flex-wrap items-center gap-3">
        <span className="mr-1 text-[15px] font-semibold">Eu sou</span>
        {PERSONAS.map((p) => (
          <Chip key={p} pressed={persona === p} onClick={() => setPersona(p)}>
            {p}
          </Chip>
        ))}
      </div>
      <h2 className="sr-only">Todas as ferramentas</h2>
      <ul
        aria-label="Ferramentas"
        className="mt-12 grid grid-cols-[repeat(auto-fill,minmax(290px,1fr))] gap-4"
      >
        {shown.map((t) => (
          <li key={t.name} className="flex">
            <Card tool={t} />
          </li>
        ))}
      </ul>
    </>
  );
}
