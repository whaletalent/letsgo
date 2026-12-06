import assert from "node:assert/strict";
import { test } from "node:test";
import {
  editedAfterApproval,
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
        approvedBy: { login: "letsgo-bot[bot]", permission: "admin" },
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
