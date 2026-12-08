import assert from "node:assert/strict";
import { test } from "node:test";
import {
  getOpenPitches,
  getRecentPRs,
  getRepoCounts,
  type Fetcher,
} from "../src/lib/github";

const ok =
  (body: unknown): Fetcher =>
  async () => ({
    ok: true,
    status: 200,
    json: async () => body,
  });

const pr = (over: Record<string, unknown> = {}) => ({
  number: 7,
  title: "guia: Lisboa",
  state: "closed",
  merged_at: null,
  user: { login: "letsgo-blog-bot[bot]", type: "Bot" },
  html_url: "https://github.com/whaletalent/letsgo/pull/7",
  ...over,
});

test("a closed PR with merged_at is merged, without it closed, open stays open", async () => {
  const f = ok([
    pr({ number: 3, merged_at: "2026-12-01T10:00:00Z" }),
    pr({ number: 2 }),
    pr({ number: 1, state: "open" }),
  ]);
  const prs = await getRecentPRs(f, undefined);
  assert.deepEqual(
    prs.map((p) => [p.number, p.state]),
    [
      [3, "merged"],
      [2, "closed"],
      [1, "open"],
    ],
  );
});

test("HTTP 403, a network error and a bad payload give []", async () => {
  const f403: Fetcher = async () => ({
    ok: false,
    status: 403,
    json: async () => ({ message: "rate limit" }),
  });
  assert.deepEqual(await getRecentPRs(f403, undefined), []);
  const boom: Fetcher = async () => {
    throw new Error("offline");
  };
  assert.deepEqual(await getRecentPRs(boom, undefined), []);
  assert.deepEqual(await getRecentPRs(ok({ not: "an array" }), undefined), []);
});

test("authors are reduced to letsgo-blog-bot, whaletalent or leitor", async () => {
  const prs = await getRecentPRs(
    ok([
      pr({ number: 4, user: { login: "letsgo-blog-bot[bot]", type: "Bot" } }),
      // A user account named like the App is not the App.
      pr({ number: 8, user: { login: "letsgo-blog-bot", type: "User" } }),
      pr({ number: 3, user: { login: "whaletalent" } }),
      pr({ number: 2, user: { login: "some-stranger" } }),
      pr({ number: 1, user: null }),
      pr({ number: 5, user: { login: "dependabot[bot]", type: "Bot" } }),
      pr({ number: 6, user: { login: "other-app", type: "Bot" } }),
      pr({ number: 7, user: { login: "x[bot]", type: "User" } }),
    ]),
    undefined,
  );
  assert.deepEqual(
    prs.map((p) => p.author),
    [
      "letsgo-blog-bot",
      "leitor",
      "whaletalent",
      "leitor",
      "leitor",
      "bot",
      "bot",
      "bot",
    ],
  );
});

test("only repository URLs become links; titles stay plain text", async () => {
  const prs = await getRecentPRs(
    ok([
      pr({
        number: 2,
        html_url: "https://evil.example/whaletalent/letsgo/pull/2",
      }),
      pr({
        number: 1,
        title: "<img src=x onerror=alert(1)>",
        html_url: "https://github.com/whaletalent/letsgo/pull/1",
      }),
    ]),
    undefined,
  );
  assert.equal(prs[0].url, "");
  assert.equal(prs[1].url, "https://github.com/whaletalent/letsgo/pull/1");
  assert.equal(prs[1].title, "<img src=x onerror=alert(1)>");
});

test("keeps at most 10 PRs and skips malformed entries", async () => {
  const many = Array.from({ length: 14 }, (_, i) => pr({ number: i + 1 }));
  const prs = await getRecentPRs(
    ok([null, { number: "x" }, { number: 5 }, ...many]),
    undefined,
  );
  assert.equal(prs.length, 10);
});

test("the token is sent only when set, and the repo URL is fixed", async () => {
  const seen: { url: string; headers: Record<string, string> }[] = [];
  const spy: Fetcher = async (url, init) => {
    seen.push({ url, headers: init.headers });
    return { ok: true, status: 200, json: async () => [] };
  };
  await getRecentPRs(spy, undefined);
  await getRecentPRs(spy, "tok");
  assert.match(
    seen[0].url,
    /^https:\/\/api\.github\.com\/repos\/whaletalent\/letsgo\/pulls\?/,
  );
  assert.equal(seen[0].headers.Authorization, undefined);
  assert.equal(seen[1].headers.Authorization, "Bearer tok");
});

test("LETSGO_OFFLINE=1 returns [] without calling the network", async () => {
  process.env.LETSGO_OFFLINE = "1";
  try {
    const never: Fetcher = async () => {
      throw new Error("must not be called");
    };
    assert.deepEqual(await getRecentPRs(never, undefined), []);
    assert.deepEqual(await getOpenPitches(never, undefined), []);
    assert.deepEqual(await getRepoCounts(never, undefined), {
      pitches: 0,
      inReview: 0,
      published: 0,
    });
  } finally {
    delete process.env.LETSGO_OFFLINE;
  }
});

test("open pitches skip PRs, keep 5 and drop unsafe links", async () => {
  const issue = (n: number, over: Record<string, unknown> = {}) => ({
    number: n,
    title: `Pauta ${n}`,
    html_url: `https://github.com/whaletalent/letsgo/issues/${n}`,
    ...over,
  });
  const pitches = await getOpenPitches(
    ok([
      issue(9, { pull_request: {} }),
      issue(8),
      issue(7),
      issue(6),
      issue(5),
      issue(4),
      issue(3),
    ]),
    undefined,
  );
  assert.deepEqual(
    pitches.map((p) => p.number),
    [8, 7, 6, 5, 4],
  );
});

test("repo counts read total_count and fall back to zeros", async () => {
  const counts = await getRepoCounts(ok({ total_count: 3 }), undefined);
  assert.deepEqual(counts, { pitches: 3, inReview: 3, published: 3 });
  const f403: Fetcher = async () => ({
    ok: false,
    status: 403,
    json: async () => ({}),
  });
  assert.deepEqual(await getRepoCounts(f403, undefined), {
    pitches: 0,
    inReview: 0,
    published: 0,
  });
});
