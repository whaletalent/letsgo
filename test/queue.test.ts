import assert from "node:assert/strict";
import { test } from "node:test";
import {
  editedAfterApproval,
  recheckApproval,
  nextApproved,
  type QueueIssue,
} from "../scripts/queue/next-approved";

const admin = { login: "owner", permission: "admin" };
const issue = (
  number: number,
  createdAt: string,
  over: Partial<QueueIssue> = {},
): QueueIssue => ({
  number,
  labels: ["aprovada"],
  createdAt,
  approvedBy: admin,
  approvedAt: "2027-01-01T00:00:00Z",
  editedAfterApproval: false,
  ...over,
});

test("nextApproved never picks a non-admin approver", () => {
  assert.equal(
    nextApproved([
      issue(9, "2027-01-02", {
        approvedBy: { login: "x", permission: "write" },
      }),
      issue(8, "2027-01-01", { approvedBy: null }),
    ]),
    null,
  );
});

test("nextApproved skips em-redacao and picks the oldest admin-approved", () => {
  assert.equal(
    nextApproved([
      issue(12, "2027-01-03"),
      issue(10, "2027-01-01"),
      issue(11, "2026-12-30", { labels: ["aprovada", "em-redacao"] }),
    ]),
    10,
  );
});

test("nextApproved returns null for an empty queue", () => {
  assert.equal(nextApproved([]), null);
});

test("nextApproved rejects issues edited after approval", () => {
  assert.equal(
    nextApproved([issue(5, "2027-01-01", { editedAfterApproval: true })]),
    null,
  );
});

test("nextApproved never accepts the bot as approver", () => {
  assert.equal(
    nextApproved([
      issue(6, "2027-01-01", {
        approvedBy: { login: "letsgo-blog-bot[bot]", permission: "admin" },
      }),
    ]),
    null,
  );
});

test("editedAfterApproval flags renames and later body edits", () => {
  const approved = "2027-01-02T10:00:00Z";
  const labeled = { event: "labeled", created_at: approved };
  assert.equal(editedAfterApproval([labeled], approved, null), false);
  assert.equal(
    editedAfterApproval([labeled], approved, "2027-01-02T09:00:00Z"),
    false,
  );
  assert.equal(
    editedAfterApproval([labeled], approved, "2027-01-02T11:00:00Z"),
    true,
  );
  assert.equal(
    editedAfterApproval(
      [labeled, { event: "renamed", created_at: "2027-01-02T10:30:00Z" }],
      approved,
      null,
    ),
    true,
  );
  assert.equal(
    editedAfterApproval(
      [{ event: "renamed", created_at: "2027-01-02T09:30:00Z" }, labeled],
      approved,
      null,
    ),
    false,
  );
});

test("editedAfterApproval fails closed on unparseable timestamps", () => {
  const ok = "2027-01-02T10:00:00Z";
  const labeled = { event: "labeled", created_at: ok };
  assert.equal(editedAfterApproval([labeled], "garbage", null), true);
  assert.equal(editedAfterApproval([labeled], ok, "garbage"), true);
  assert.equal(
    editedAfterApproval(
      [labeled, { event: "renamed", created_at: "x" }],
      ok,
      null,
    ),
    true,
  );
  assert.equal(
    editedAfterApproval([labeled, { event: "renamed" }], ok, null),
    true,
  );
});

// The write job's re-check, on a snapshot fetched just before the agent runs.
const snapshot = (over: Record<string, unknown> = {}) => ({
  state: "OPEN",
  title: "Pitch",
  body: "Corpo",
  lastEditedAt: null as string | null,
  labels: { nodes: [{ name: "aprovada" }, { name: "em-redacao" }] },
  timelineItems: {
    nodes: [
      {
        __typename: "LabeledEvent",
        createdAt: "2027-01-02T10:00:00Z",
        actor: { __typename: "User", login: "owner" },
        label: { name: "aprovada" },
      },
    ] as Record<string, unknown>[],
  },
  ...over,
});
const perms = (map: Record<string, string>) => (login: string) =>
  map[login] ?? "none";

test("recheckApproval pins title and body when the approval still holds", () => {
  const r = recheckApproval(snapshot(), perms({ owner: "admin" }));
  assert.deepEqual(r, { ok: true, title: "Pitch", body: "Corpo" });
});

test("recheckApproval fails on an edit or rename after the approval", () => {
  const edited = recheckApproval(
    snapshot({ lastEditedAt: "2027-01-02T10:05:00Z" }),
    perms({ owner: "admin" }),
  );
  assert.equal(edited.ok, false);
  const s = snapshot();
  s.timelineItems.nodes.push({
    __typename: "RenamedTitleEvent",
    createdAt: "2027-01-02T10:06:00Z",
  });
  const renamed = recheckApproval(s, perms({ owner: "admin" }));
  assert.equal(renamed.ok, false);
  // An edit before the approval is fine.
  const before = recheckApproval(
    snapshot({ lastEditedAt: "2027-01-02T09:00:00Z" }),
    perms({ owner: "admin" }),
  );
  assert.equal(before.ok, true);
});

test("recheckApproval fails when the approver is not an admin or is the bot", () => {
  assert.equal(
    recheckApproval(snapshot(), perms({ owner: "write" })).ok,
    false,
  );
  const s = snapshot();
  s.timelineItems.nodes = [
    {
      __typename: "LabeledEvent",
      createdAt: "2027-01-02T10:00:00Z",
      actor: { __typename: "Bot", login: "letsgo-blog-bot" },
      label: { name: "aprovada" },
    },
  ];
  // Even if a lookup said admin, the bot never approves.
  assert.equal(
    recheckApproval(
      s,
      perms({ "letsgo-blog-bot[bot]": "admin", "letsgo-blog-bot": "admin" }),
    ).ok,
    false,
  );
});

test("recheckApproval uses the last aprovada label and fails closed", () => {
  const s = snapshot();
  s.timelineItems.nodes.push({
    __typename: "LabeledEvent",
    createdAt: "2027-01-03T10:00:00Z",
    actor: { __typename: "User", login: "stranger" },
    label: { name: "aprovada" },
  });
  assert.equal(
    recheckApproval(s, perms({ owner: "admin", stranger: "write" })).ok,
    false,
  );
  // No approval event, label gone, or issue closed.
  assert.equal(
    recheckApproval(
      snapshot({ timelineItems: { nodes: [] } }),
      perms({ owner: "admin" }),
    ).ok,
    false,
  );
  assert.equal(
    recheckApproval(
      snapshot({ labels: { nodes: [{ name: "em-redacao" }] } }),
      perms({ owner: "admin" }),
    ).ok,
    false,
  );
  assert.equal(
    recheckApproval(snapshot({ state: "CLOSED" }), perms({ owner: "admin" }))
      .ok,
    false,
  );
});
