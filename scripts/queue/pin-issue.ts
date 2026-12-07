// Usage: pin-issue.ts <issue> <out.json>
// Run by the redator's write job before the agent starts. Takes one fresh
// snapshot of the issue (title, body, lastEditedAt, the `aprovada` label
// events with their actors, renames), re-checks the approval with the queue's
// rules and, only if it still holds, writes the title and body fenced as
// untrusted text. Otherwise it exits 1: the job fails and rollback puts the
// issue back in the queue.
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { permissionOf, repoFrom } from "../lib/gh";
import { fetchSnapshot, recheckApproval } from "./next-approved";

const [arg, out] = process.argv.slice(2);
const number = Number(arg);
if (!/^[0-9]+$/.test(arg ?? "") || !out) {
  console.error("usage: pin-issue.ts <issue> <out.json>");
  process.exit(2);
}
try {
  const repo = repoFrom();
  const result = recheckApproval(fetchSnapshot(repo, number), (login) =>
    permissionOf(repo, login),
  );
  if (!result.ok) {
    console.error(`pin-issue: #${number} not pinned: ${result.reason}`);
    process.exit(1);
  }
  const pinned = {
    number,
    title: { untrusted_issue_text: result.title },
    body: { untrusted_issue_text: result.body },
  };
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, `${JSON.stringify(pinned, null, 2)}\n`);
} catch (error) {
  console.error(
    `pin-issue: ${error instanceof Error ? error.message : String(error)}`,
  );
  process.exit(1);
}
