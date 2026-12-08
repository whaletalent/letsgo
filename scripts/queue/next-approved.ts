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

const BOT = "letsgo-blog-bot[bot]";

// The approval holds: the last `aprovada` label came from an admin (never the
// bot), and the title and body were not changed after it.
export const approvalHolds = (
  i: Pick<QueueIssue, "approvedBy" | "editedAfterApproval">,
): boolean =>
  !i.editedAfterApproval &&
  i.approvedBy !== null &&
  i.approvedBy.login !== BOT &&
  isAdmin(i.approvedBy.permission);

export function nextApproved(issues: QueueIssue[]): number | null {
  const eligible = issues
    .filter(
      (i) =>
        i.labels.includes("aprovada") &&
        !i.labels.includes("em-redacao") &&
        approvalHolds(i),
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

// One GraphQL snapshot of an issue, taken in the write job just before the
// agent runs: the text the agent gets and what the approval check needs.
export type IssueSnapshot = {
  state: string;
  title: string;
  body: string;
  lastEditedAt: string | null;
  labels: { nodes: { name: string }[] };
  timelineItems: { nodes: Record<string, unknown>[] };
};

export const SNAPSHOT_QUERY =
  "query($owner:String!,$name:String!,$number:Int!){repository(owner:$owner,name:$name){issue(number:$number){" +
  "state title body lastEditedAt labels(first:100){nodes{name}} " +
  "timelineItems(last:100,itemTypes:[LABELED_EVENT,RENAMED_TITLE_EVENT]){nodes{__typename " +
  "... on LabeledEvent{createdAt actor{__typename login} label{name}} " +
  "... on RenamedTitleEvent{createdAt}}}}}}";

// GraphQL gives an App's login without the REST `[bot]` suffix.
function restLogin(actor: unknown): string | undefined {
  if (!actor || typeof actor !== "object") return undefined;
  const { __typename, login } = actor as Record<string, unknown>;
  if (typeof login !== "string" || !login) return undefined;
  return __typename === "Bot" && !login.endsWith("[bot]")
    ? `${login}[bot]`
    : login;
}

// Re-checks the approval on a snapshot, with the same rules as the queue:
// still open, still `aprovada` (and `em-redacao`, set by prepare), last
// approved by an admin who is not the bot, not edited or renamed since.
// Returns the text to pin, or why it must not be used.
export function recheckApproval(
  issue: IssueSnapshot,
  permissionOf: (login: string) => string,
): { ok: true; title: string; body: string } | { ok: false; reason: string } {
  const labels = issue.labels.nodes.map((l) => l.name);
  if (issue.state !== "OPEN") return { ok: false, reason: "issue not open" };
  if (!labels.includes("aprovada") || !labels.includes("em-redacao"))
    return { ok: false, reason: "aprovada or em-redacao label missing" };
  const events: TimelineEvent[] = issue.timelineItems.nodes.map((n) => ({
    event:
      n.__typename === "LabeledEvent"
        ? "labeled"
        : n.__typename === "RenamedTitleEvent"
          ? "renamed"
          : String(n.__typename),
    created_at: typeof n.createdAt === "string" ? n.createdAt : undefined,
    label: n.label as TimelineEvent["label"],
    actor: { login: restLogin(n.actor) ?? "" },
  }));
  const last = events
    .filter((e) => e.event === "labeled" && e.label?.name === "aprovada")
    .at(-1);
  const login = last?.actor?.login;
  if (!last || !login) return { ok: false, reason: "no approval found" };
  const approvedAt = last.created_at ?? null;
  const holds = approvalHolds({
    approvedBy: {
      login,
      permission: login === BOT ? "none" : permissionOf(login),
    },
    editedAfterApproval: editedAfterApproval(
      events,
      approvedAt,
      issue.lastEditedAt,
    ),
  });
  if (!holds)
    return {
      ok: false,
      reason: "edited or renamed after the approval, or approver not an admin",
    };
  return { ok: true, title: issue.title, body: issue.body };
}

export function fetchSnapshot(repo: string, number: number): IssueSnapshot {
  const [owner, name] = repo.split("/");
  const out = ghJson<{ data: { repository: { issue: IssueSnapshot } } }>([
    "api",
    "graphql",
    "-f",
    `query=${SNAPSHOT_QUERY}`,
    "-f",
    `owner=${owner}`,
    "-f",
    `name=${name}`,
    "-F",
    `number=${number}`,
  ]);
  return out.data.repository.issue;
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
