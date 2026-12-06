import type { ReactNode } from "react";

export const WRAP = "mx-auto max-w-[1320px] px-[clamp(16px,3vw,40px)]";

// Eyebrow + serif heading (+ optional aside copy) shared by the home sections.
export function SectionHead({
  eyebrow,
  title,
  aside,
  tone = "default",
}: {
  eyebrow: string;
  title: ReactNode;
  aside?: ReactNode;
  tone?: "default" | "dark";
}) {
  return (
    <div className="mb-12 flex flex-wrap items-end justify-between gap-6">
      <div className="max-w-[760px]">
        <p
          className={`mono mb-4 text-xs uppercase ${tone === "dark" ? "text-[#A9BBB7]" : "text-muted"}`}
        >
          {eyebrow}
        </p>
        <h2 className="serif text-[clamp(44px,5.6vw,84px)] leading-[0.95]">
          {title}
        </h2>
      </div>
      {aside}
    </div>
  );
}
