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
  approvedAt: string | null;
  // Title renamed, or body edited, after the approving label.
  editedAfterApproval: boolean;
};

const BOT = "letsgo-bot[bot]";

export function nextApproved(issues: QueueIssue[]): number | null {
  const eligible = issues
    .filter(
      (i) =>
        i.labels.includes("aprovada") &&
        !i.labels.includes("em-redacao") &&
        !i.editedAfterApproval &&
        i.approvedBy !== null &&
        i.approvedBy.login !== BOT &&
        isAdmin(i.approvedBy.permission),
    )
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  return eligible[0]?.number ?? null;
}

type TimelineEvent = {
  event: string;
  created_at?: string;
  label?: { name: string };
  actor?: { login: string } | null;
};

// True if the title was renamed after `approvedAt`, or the body was last
// edited after it. Fails closed: no approval time means edited.
export function editedAfterApproval(
  events: TimelineEvent[],
  approvedAt: string | null,
  lastEditedAt: string | null,
): boolean {
  if (!approvedAt) return true;
  const at = Date.parse(approvedAt);
  if (Number.isNaN(at)) return true;
  if (lastEditedAt) {
    const edited = Date.parse(lastEditedAt);
    if (Number.isNaN(edited) || edited > at) return true;
  }
  return events.some((e) => {
    if (e.event !== "renamed") return false;
    const when = Date.parse(e.created_at ?? "");
    return Number.isNaN(when) || when > at;
  });
}

function lastEditedAt(repo: string, number: number): string | null {
  const [owner, name] = repo.split("/");
  const out = ghJson<{
    data: { repository: { issue: { lastEditedAt: string | null } } };
  }>([
    "api",
    "graphql",
    "-f",
    "query=query($owner:String!,$name:String!,$number:Int!){repository(owner:$owner,name:$name){issue(number:$number){lastEditedAt}}}",
    "-f",
    `owner=${owner}`,
    "-f",
    `name=${name}`,
    "-F",
    `number=${number}`,
  ]);
  return out.data.repository.issue.lastEditedAt;
}

function main() {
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
    const last = labeled.at(-1);
    const login = last?.actor?.login;
    let approvedBy: QueueIssue["approvedBy"] = null;
    if (login) {
      if (!permissions.has(login))
        permissions.set(login, permissionOf(repo, login));
      approvedBy = { login, permission: permissions.get(login) as string };
    }
    const approvedAt = last?.created_at ?? null;
    return {
      number: i.number,
      createdAt: i.createdAt,
      labels: i.labels.map((l) => l.name),
      approvedBy,
      approvedAt,
      editedAfterApproval: editedAfterApproval(
        pages.flat(),
        approvedAt,
        lastEditedAt(repo, i.number),
      ),
    };
  });
  const next = nextApproved(issues);
  if (next !== null) console.log(next);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  // Fails closed: on any error nothing is printed, so no issue is picked.
  try {
    main();
  } catch (error) {
    console.error(
      `next-approved: ${error instanceof Error ? error.message : String(error)}`,
    );
  }
}
