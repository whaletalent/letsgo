import assert from "node:assert/strict";
import { test } from "node:test";
import { nextApproved, type QueueIssue } from "../scripts/queue/next-approved";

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
