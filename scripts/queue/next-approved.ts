// Prints the number of the oldest open issue labelled `aprovada` whose last
// `aprovada` label was applied by an admin, or nothing. Always exits 0.
import { fileURLToPath } from "node:url";
import { isAdmin } from "../guards/is-admin";
import { gh, ghJson, permissionOf, repoFrom } from "../lib/gh";

export type QueueIssue = {
  number: number;
  labels: string[];
  createdAt: string;
  approvedBy: { login: string; permission: string } | null;
};

export function nextApproved(issues: QueueIssue[]): number | null {
  const eligible = issues
    .filter(
      (i) =>
        i.labels.includes("aprovada") &&
        !i.labels.includes("em-redacao") &&
        i.approvedBy !== null &&
        isAdmin(i.approvedBy.permission),
    )
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  return eligible[0]?.number ?? null;
}

type TimelineEvent = {
  event: string;
  label?: { name: string };
  actor?: { login: string } | null;
};

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const repo = repoFrom(process.argv[2]);
  const listed = ghJson<
    { number: number; createdAt: string; labels: { name: string }[] }[]
  >([
    "issue",
    "list",
    "--repo",
    repo,
    "--label",
    "aprovada",
    "--state",
    "open",
    "--limit",
    "100",
    "--json",
    "number,createdAt,labels",
  ]);
  const permissions = new Map<string, string>();
  const issues: QueueIssue[] = listed.map((i) => {
    const pages = JSON.parse(
      gh([
        "api",
        "--paginate",
        "--slurp",
        `repos/${repo}/issues/${i.number}/timeline`,
      ]),
    ) as TimelineEvent[][];
    const labeled = pages
      .flat()
      .filter((e) => e.event === "labeled" && e.label?.name === "aprovada");
    const login = labeled.at(-1)?.actor?.login;
    let approvedBy: QueueIssue["approvedBy"] = null;
    if (login) {
      if (!permissions.has(login))
        permissions.set(login, permissionOf(repo, login));
      approvedBy = { login, permission: permissions.get(login) as string };
    }
    return {
      number: i.number,
      createdAt: i.createdAt,
      labels: i.labels.map((l) => l.name),
      approvedBy,
    };
  });
  const next = nextApproved(issues);
  if (next !== null) console.log(next);
}
