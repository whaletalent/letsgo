import { REPO_URL } from "@/lib/site";

export function ProcessCard({
  process,
}: {
  process: { issue: number; pr: number; corrections: number };
}) {
  const link = "mono font-bold text-paper underline hover:text-accent";
  return (
    <div className="mt-4 rounded-[22px] bg-ink px-6 py-[22px] text-paper">
      <p className="mono text-xs uppercase text-[#A9BBB7]">
        Como este texto foi feito
      </p>
      <p className="mt-1.5 text-base leading-relaxed">
        Pauta{" "}
        <a
          href={`${REPO_URL}/issues/${process.issue}`}
          target="_blank"
          rel="noopener noreferrer"
          className={link}
        >
          #{process.issue}
        </a>{" "}
        do pauteiro · PR{" "}
        <a
          href={`${REPO_URL}/pull/${process.pr}`}
          target="_blank"
          rel="noopener noreferrer"
          className={link}
        >
          #{process.pr}
        </a>{" "}
        do redator ·{" "}
        <b>
          {process.corrections}{" "}
          {process.corrections === 1 ? "correção" : "correções"}
        </b>{" "}
        do checador
      </p>
    </div>
  );
}
