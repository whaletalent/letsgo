// Exit 0 if the bot opened fewer than the daily cap of PRs today (UTC), 1 if not.
import { fileURLToPath } from "node:url";
import { ghJson, repoFrom } from "../lib/gh";

export function underCap(
  prs: { createdAt: string; author: string }[],
  botLogin: string,
  todayUTC: string,
  cap = 2,
): boolean {
  const today = prs.filter(
    (p) => p.author === botLogin && p.createdAt.slice(0, 10) === todayUTC,
  );
  return today.length < cap;
}

// gh reports app authors as `app/<name>` or `<name>`; the API as `<name>[bot]`.
const bare = (login: string) =>
  login.replace(/^app\//, "").replace(/\[bot\]$/, "");

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const bot = process.env.BOT_LOGIN ?? "letsgo-blog-bot[bot]";
  const repo = repoFrom(process.argv[2]);
  const today = new Date().toISOString().slice(0, 10);
  const raw = ghJson<{ createdAt: string; author: { login: string } | null }[]>(
    [
      "pr",
      "list",
      "--repo",
      repo,
      "--state",
      "all",
      "--limit",
      "100",
      "--json",
      "createdAt,author",
    ],
  );
  const prs = raw.map((p) => ({
    createdAt: p.createdAt,
    author:
      p.author && bare(p.author.login) === bare(bot)
        ? bot
        : (p.author?.login ?? ""),
  }));
  const ok = underCap(prs, bot, today);
  console.log(
    ok
      ? `pr-cap: ${bot} is under the daily cap`
      : `pr-cap: ${bot} reached the daily PR cap for ${today}`,
  );
  process.exit(ok ? 0 : 1);
}
