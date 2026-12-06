import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import {
  readExecutionFile,
  renderSummary,
  usageSummary,
} from "../scripts/usage-summary";

const fixture = JSON.parse(
  readFileSync("test/fixtures/usage/execution.json", "utf8"),
) as unknown;

const zeros = {
  turns: 0,
  inputTokens: 0,
  cacheReadTokens: 0,
  cacheWriteTokens: 0,
  outputTokens: 0,
  model: "",
};

test("usageSummary sums 3 assistant messages, deduped by message id", () => {
  assert.deepEqual(usageSummary(fixture), {
    turns: 3,
    inputTokens: 115,
    cacheReadTokens: 4000,
    cacheWriteTokens: 2300,
    outputTokens: 275,
    model: "claude-sonnet-4-5",
  });
});

test("usageSummary returns zeros on empty or invalid input, never throws", () => {
  for (const bad of [
    undefined,
    null,
    "",
    "not json",
    42,
    {},
    [],
    [null, 1, "x"],
    [{ type: "assistant" }],
    [{ type: "assistant", message: { usage: "nope" } }],
  ]) {
    assert.deepEqual(usageSummary(bad), zeros, JSON.stringify(bad));
  }
});

test("usageSummary ignores negative or non-numeric token counts", () => {
  const u = usageSummary([
    {
      type: "assistant",
      message: {
        id: "m",
        model: "x",
        usage: {
          input_tokens: -5,
          output_tokens: "7",
          cache_read_input_tokens: 3,
        },
      },
    },
  ]);
  assert.equal(u.turns, 1);
  assert.equal(u.inputTokens, 0);
  assert.equal(u.outputTokens, 0);
  assert.equal(u.cacheReadTokens, 3);
});

test("readExecutionFile returns undefined for a missing or invalid file", () => {
  assert.equal(readExecutionFile(""), undefined);
  assert.equal(readExecutionFile("/nonexistent/claude.json"), undefined);
  assert.equal(
    readExecutionFile("test/fixtures/search-console.csv"),
    undefined,
  );
  assert.ok(
    Array.isArray(readExecutionFile("test/fixtures/usage/execution.json")),
  );
});

test("renderSummary renders a Markdown table", () => {
  const md = renderSummary(usageSummary(fixture));
  assert.match(md, /^## /m);
  assert.match(md, /\| Turns \| 3 \|/);
  assert.match(md, /\| Input tokens \| 115 \|/);
  assert.match(md, /\| Cache read tokens \| 4000 \|/);
  assert.match(md, /\| Cache write tokens \| 2300 \|/);
  assert.match(md, /\| Output tokens \| 275 \|/);
  assert.match(md, /\| Model \| claude-sonnet-4-5 \|/);
});

test("renderSummary escapes the model name", () => {
  const md = renderSummary({ ...zeros, model: "a|b\n<x>" });
  assert.doesNotMatch(md, /a\|b/);
  assert.doesNotMatch(md, /<x>/);
});
