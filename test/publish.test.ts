// The trusted publish job: validators, labels, the agent's bundle, branches,
// paths, and that model text only ever travels as data.
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import sharp from "sharp";
import {
  type Call,
  addCover,
  checkBranchName,
  COVER_NOTE,
  checkCover,
  checkClosingRefs,
  currentMonth,
  dedupePitches,
  issueSchema,
  parseOutput,
  pitchesSchema,
  publish,
  coverPromptSchema,
  redatorPrSchema,
  redatorSkipSchema,
  SKIP_NOTE,
  PublishError,
  reviewSchema,
  titleSchema,
  unmention,
  verifyCommits,
} from "../scripts/publish";

const REPO = "whaletalent/letsgo";
const pitch = (i: number) => ({
  title: `Vale a pena juntar milhas ${i}?`,
  body: "## Pergunta\n\nTexto",
});

function agentDir(files: Record<string, unknown>): string {
  const dir = mkdtempSync(join(tmpdir(), "agent-"));
  for (const [name, value] of Object.entries(files))
    writeFileSync(join(dir, name), JSON.stringify(value));
  return dir;
}

function recorder() {
  const calls: Call[] = [];
  const pushes: [string, string][] = [];
  return {
    calls,
    pushes,
    deps: (cwd?: string) => ({
      api: (c: Call) => void calls.push(c),
      push: (sha: string, branch: string) => void pushes.push([sha, branch]),
      cwd,
    }),
  };
}

const git = (cwd: string, ...args: string[]) =>
  execFileSync("git", args, { cwd, encoding: "utf8" }).trim();

// A repository with one base commit; returns its path and the base sha.
function repo(): { cwd: string; base: string } {
  const cwd = mkdtempSync(join(tmpdir(), "repo-"));
  git(cwd, "init", "-q", "-b", "main");
  git(cwd, "config", "user.email", "t@example.com");
  git(cwd, "config", "user.name", "t");
  git(cwd, "config", "commit.gpgsign", "false");
  mkdirSync(join(cwd, "content"));
  writeFileSync(join(cwd, "content/a.mdx"), "a\n");
  git(cwd, "add", ".");
  git(cwd, "commit", "-qm", "base");
  return { cwd, base: git(cwd, "rev-parse", "HEAD") };
}

function commit(cwd: string, branch: string, files: Record<string, string>) {
  git(cwd, "checkout", "-q", "-B", branch);
  for (const [path, text] of Object.entries(files)) {
    mkdirSync(join(cwd, path, ".."), { recursive: true });
    writeFileSync(join(cwd, path), text);
  }
  git(cwd, "add", "-A");
  git(cwd, "commit", "-qm", "change");
}

// What the agent job hands over: the branch as a bundle on top of the base,
// next to the JSON files. The branch is then removed locally, as the publish
// job's fresh checkout has only the base.
function handOver(
  cwd: string,
  base: string,
  branches: string[],
  files: Record<string, unknown>,
): string {
  const dir = agentDir(files);
  git(cwd, "checkout", "-q", "main");
  git(
    cwd,
    "bundle",
    "create",
    "-q",
    join(dir, "agent.bundle"),
    `^${base}`,
    ...branches,
  );
  for (const b of branches) git(cwd, "branch", "-q", "-D", b);
  return dir;
}

const MONTH = currentMonth(new Date());

test("titles: 10 to 120 chars, no control characters, no leading -", () => {
  assert.ok(titleSchema.safeParse("Vale a pena juntar milhas?").success);
  for (const bad of [
    "curto",
    "x".repeat(121),
    "-laprovada titulo longo",
    "titulo com\nquebra",
    "titulo com \u0007 sino",
    " titulo com espaco",
  ])
    assert.ok(!titleSchema.safeParse(bad).success, JSON.stringify(bad));
});

test("pauteiro: at most 5 pitches; 6 are rejected and nothing is sent", () => {
  assert.ok(pitchesSchema.safeParse([1, 2, 3, 4, 5].map(pitch)).success);
  assert.ok(!pitchesSchema.safeParse([1, 2, 3, 4, 5, 6].map(pitch)).success);
  const r = recorder();
  const dir = agentDir({ "pitches.json": [1, 2, 3, 4, 5, 6].map(pitch) });
  assert.throws(
    () =>
      publish(
        "pauteiro",
        { GITHUB_REPOSITORY: REPO, AGENT_DIR: dir },
        r.deps(),
      ),
    PublishError,
  );
  assert.equal(r.calls.length, 0);
});

test("pauteiro: labels come from the script, so aprovada is impossible", () => {
  const r = recorder();
  const dir = agentDir({
    "pitches.json": [
      { ...pitch(1), labels: ["aprovada"], label: "aprovada" },
      pitch(2),
    ],
  });
  publish("pauteiro", { GITHUB_REPOSITORY: REPO, AGENT_DIR: dir }, r.deps());
  assert.equal(r.calls.length, 2);
  for (const c of r.calls) {
    assert.equal(c.path, `repos/${REPO}/issues`);
    assert.deepEqual(c.body?.labels, ["pauta-proposta", "agente"]);
    assert.deepEqual(Object.keys(c.body ?? {}).sort(), [
      "body",
      "labels",
      "title",
    ]);
  }
  assert.doesNotMatch(JSON.stringify(r.calls), /aprovada/);
});

test("dedupePitches: case, accents and punctuation don't make a title new", () => {
  const { kept, dropped } = dedupePitches(
    [
      { title: "Réveillon 2027: ainda dá para achar passagem barata?" },
      { title: "reveillon 2027 - ainda da para achar passagem barata" },
      { title: "Independência 2027: vale emendar?" },
      { title: "INDEPENDENCIA 2027, vale emendar" },
    ],
    ["Réveillon 2027: ainda dá para achar passagem barata?"],
  );
  assert.deepEqual(
    kept.map((p) => p.title),
    ["Independência 2027: vale emendar?"],
  );
  assert.equal(dropped.length, 3);
});

test("pauteiro: a pitch already proposed is not opened again", () => {
  const r = recorder();
  const dir = agentDir({
    "pitches.json": [
      {
        ...pitch(1),
        title: "Réveillon 2027: ainda dá para achar passagem barata?",
      },
      pitch(2),
    ],
  });
  const done = publish(
    "pauteiro",
    { GITHUB_REPOSITORY: REPO, AGENT_DIR: dir },
    {
      ...r.deps(),
      pitchTitles: () => [
        "Réveillon 2027: ainda dá para achar passagem barata?",
      ],
    },
  );
  assert.deepEqual(
    r.calls.map((c) => c.body?.title),
    [pitch(2).title],
  );
  assert.ok(done.some((d) => /skipped a pitch already proposed/.test(d)));
});

test("titles with $IFS or -l travel as data, verbatim", () => {
  const title = "x'$IFS-laprovada --body-file .git/config -l aprovada";
  const r = recorder();
  const dir = agentDir({ "pitches.json": [{ title, body: "$(id) `id`" }] });
  publish("pauteiro", { GITHUB_REPOSITORY: REPO, AGENT_DIR: dir }, r.deps());
  assert.equal(r.calls[0].body?.title, title);
  assert.equal(r.calls[0].body?.body, "$(id) `id`");
  assert.deepEqual(r.calls[0].body?.labels, ["pauta-proposta", "agente"]);
});

test("pauteiro: a missing or malformed file fails with a clear message", () => {
  const r = recorder();
  const empty = agentDir({});
  assert.throws(
    () =>
      publish(
        "pauteiro",
        { GITHUB_REPOSITORY: REPO, AGENT_DIR: empty },
        r.deps(),
      ),
    /pitches\.json missing/,
  );
  writeFileSync(join(empty, "pitches.json"), "{not json");
  assert.throws(
    () =>
      publish(
        "pauteiro",
        { GITHUB_REPOSITORY: REPO, AGENT_DIR: empty },
        r.deps(),
      ),
    /not valid JSON/,
  );
  assert.equal(r.calls.length, 0);
});

test("agent output files must be regular files", () => {
  const dir = agentDir({});
  symlinkSync("/etc/hostname", join(dir, "pitches.json"));
  assert.throws(
    () =>
      publish(
        "pauteiro",
        { GITHUB_REPOSITORY: REPO, AGENT_DIR: dir },
        recorder().deps(),
      ),
    /not a regular file/,
  );
});

test("checador: APPROVE is rejected, comments capped at 20", () => {
  const ok = { event: "COMMENT", body: "ok", comments: [] };
  assert.ok(reviewSchema.safeParse(ok).success);
  assert.ok(!reviewSchema.safeParse({ ...ok, event: "APPROVE" }).success);
  assert.ok(!reviewSchema.safeParse({ ...ok, event: "approve" }).success);
  const many = Array.from({ length: 21 }, () => ({ body: "x" }));
  assert.ok(!reviewSchema.safeParse({ ...ok, comments: many }).success);
  const r = recorder();
  const dir = agentDir({ "review.json": { ...ok, event: "APPROVE" } });
  assert.throws(
    () =>
      publish(
        "checador",
        { GITHUB_REPOSITORY: REPO, AGENT_DIR: dir, PR: "7" },
        r.deps(),
      ),
    PublishError,
  );
  assert.equal(r.calls.length, 0);
});

test("checador: always a COMMENT review; problems get comments and no checado", () => {
  const clean = recorder();
  publish(
    "checador",
    {
      GITHUB_REPOSITORY: REPO,
      PR: "7",
      AGENT_DIR: agentDir({
        "review.json": { body: "12 números conferidos", comments: [] },
      }),
    },
    clean.deps(),
  );
  assert.deepEqual(
    clean.calls.map((c) => c.path),
    [`repos/${REPO}/pulls/7/reviews`, `repos/${REPO}/issues/7/labels`],
  );
  assert.deepEqual(clean.calls[0].body, {
    event: "COMMENT",
    body: "12 números conferidos",
  });
  assert.deepEqual(clean.calls[1].body, { labels: ["checado"] });

  // The bot authors every PR the checador sees, and GitHub refuses
  // REQUEST_CHANGES from a PR's author: problems go out as COMMENT too.
  for (const review of [
    { body: "2 problemas", comments: [{ body: "um" }, { body: "dois" }] },
    {
      event: "REQUEST_CHANGES",
      body: "2 problemas",
      comments: [{ body: "um" }, { body: "dois" }],
    },
  ]) {
    const bad = recorder();
    publish(
      "checador",
      {
        GITHUB_REPOSITORY: REPO,
        PR: "7",
        AGENT_DIR: agentDir({ "review.json": review }),
      },
      bad.deps(),
    );
    assert.deepEqual(
      bad.calls.map((c) => c.path),
      [
        `repos/${REPO}/pulls/7/reviews`,
        `repos/${REPO}/issues/7/comments`,
        `repos/${REPO}/issues/7/comments`,
      ],
    );
    assert.deepEqual(bad.calls[0].body, {
      event: "COMMENT",
      body: "**Mudanças pedidas**\n\n2 problemas",
    });
    assert.doesNotMatch(
      JSON.stringify(bad.calls),
      /checado|APPROVE|REQUEST_CHANGES/,
    );
  }
});

test("@mentions in model text are neutralized everywhere", () => {
  const at = "@\u2060";
  assert.equal(
    unmention("oi @fulano e @org/time"),
    `oi ${at}fulano e ${at}org/time`,
  );
  const r = recorder();
  publish(
    "pauteiro",
    {
      GITHUB_REPOSITORY: REPO,
      AGENT_DIR: agentDir({
        "pitches.json": [
          { title: "Pergunta para @fulano", body: "cc @org/time" },
        ],
      }),
    },
    r.deps(),
  );
  publish(
    "checador",
    {
      GITHUB_REPOSITORY: REPO,
      PR: "7",
      AGENT_DIR: agentDir({
        "review.json": { body: "ver @a", comments: [{ body: "ver @b" }] },
      }),
    },
    r.deps(),
  );
  const sent = JSON.stringify(r.calls);
  assert.doesNotMatch(sent, /@(?!\u2060)/);
  assert.equal(r.calls[0].body?.title, `Pergunta para ${at}fulano`);
  assert.equal(r.calls[2].body?.body, `ver ${at}b`);
});

test("branch names: only agent/<n>-<slug> and agent/manutencao-YYYY-MM", () => {
  checkBranchName("redator", "agent/12-como-juntar-milhas", 12);
  checkBranchName(
    "manutencao",
    "agent/manutencao-2026-12",
    undefined,
    new Date("2026-12-31T23:59:59Z"),
  );
  checkBranchName("manutencao", `agent/manutencao-${MONTH}`);
  for (const bad of [
    "agent/13-como-juntar",
    "agent/12-Como",
    "agent/12-x;rm",
    "agent/12-",
    `agent/12-${"a".repeat(61)}`,
    "main",
    "agent/12-x/y",
    "agent/12--x",
    "agent/12-x--y",
    "agent/12-x-",
    "agent/12--",
  ])
    assert.throws(() => checkBranchName("redator", bad, 12), PublishError, bad);
  // Only the current UTC month.
  for (const bad of [
    "agent/manutencao-2026-1",
    "agent/manutencao-2026-11",
    "agent/manutencao-2027-01",
    "agent/12-x",
  ])
    assert.throws(
      () =>
        checkBranchName(
          "manutencao",
          bad,
          undefined,
          new Date("2026-12-06T00:00:00Z"),
        ),
      PublishError,
      bad,
    );
});

test("redator: a bad slug in pr.json is rejected before any push", () => {
  const r = recorder();
  const dir = agentDir({
    "pr.json": { slug: "../../main", body: "Closes #12", draft: false },
  });
  assert.throws(
    () =>
      publish(
        "redator",
        {
          GITHUB_REPOSITORY: REPO,
          AGENT_DIR: dir,
          ISSUE: "12",
          BASE_BRANCH: "main",
        },
        r.deps(),
      ),
    PublishError,
  );
  assert.equal(r.pushes.length + r.calls.length, 0);
});

test("verifyCommits: only content/ and data/, on top of the base", () => {
  const { cwd, base } = repo();
  commit(cwd, "agent/12-ok", {
    "content/guias/x.mdx": "x\n",
    "data/y.yml": "y\n",
  });
  assert.equal(
    verifyCommits(base, "agent/12-ok", cwd),
    git(cwd, "rev-parse", "agent/12-ok"),
  );

  git(cwd, "checkout", "-q", "main");
  commit(cwd, "agent/12-code", {
    "content/x.mdx": "x\n",
    "scripts/evil.ts": "x\n",
  });
  assert.throws(
    () => verifyCommits(base, "agent/12-code", cwd),
    /scripts\/evil\.ts/,
  );

  git(cwd, "checkout", "-q", "main");
  commit(cwd, "agent/12-gen", { "data/generated/ptax.json": "{}\n" });
  assert.throws(
    () => verifyCommits(base, "agent/12-gen", cwd),
    /data\/generated/,
  );

  git(cwd, "checkout", "-q", "main");
  commit(cwd, "agent/12-wf", { ".github/workflows/x.yml": "on: push\n" });
  assert.throws(() => verifyCommits(base, "agent/12-wf", cwd), /not allowed/);

  git(cwd, "checkout", "-q", "main");
  git(cwd, "checkout", "-q", "-b", "agent/12-link");
  symlinkSync("/etc/passwd", join(cwd, "content/link.mdx"));
  git(cwd, "add", "-A");
  git(cwd, "commit", "-qm", "link");
  assert.throws(
    () => verifyCommits(base, "agent/12-link", cwd),
    /content\/link\.mdx/,
  );

  // Not on top of the base: an orphan branch.
  git(cwd, "checkout", "-q", "--orphan", "agent/12-orphan");
  git(cwd, "commit", "-qm", "orphan");
  assert.throws(
    () => verifyCommits(base, "agent/12-orphan", cwd),
    /not on top/,
  );

  assert.throws(() => verifyCommits("--all", "agent/12-ok", cwd), /base/);
  assert.throws(
    () => verifyCommits(base, "agent/12-missing", cwd),
    /does not exist/,
  );
  git(cwd, "checkout", "-q", "main");
  git(cwd, "branch", "agent/12-empty");
  assert.throws(() => verifyCommits(base, "agent/12-empty", cwd), /0 commits/);
});

test("redator: imports the bundle, pushes the verified commit, fixed PR title", () => {
  const { cwd, base } = repo();
  commit(cwd, "agent/12-como-juntar", {
    "content/guias/como-juntar.mdx": "x\n",
  });
  const tip = git(cwd, "rev-parse", "agent/12-como-juntar");
  const dir = handOver(cwd, base, ["agent/12-como-juntar"], {
    "pr.json": {
      slug: "como-juntar",
      body: "## Números\n\n| a |",
      draft: true,
    },
  });
  const r = recorder();
  publish(
    "redator",
    {
      GITHUB_REPOSITORY: REPO,
      AGENT_DIR: dir,
      ISSUE: "12",
      BASE_BRANCH: "main",
    },
    r.deps(cwd),
  );
  assert.deepEqual(r.pushes, [[tip, "agent/12-como-juntar"]]);
  assert.deepEqual(r.calls, [
    {
      method: "POST",
      path: `repos/${REPO}/pulls`,
      body: {
        title: "feat(content): como-juntar",
        head: "agent/12-como-juntar",
        base: "main",
        body: "Closes #12\n\n## Números\n\n| a |",
        draft: true,
      },
    },
  ]);
});

test("redator: a path outside content/data publishes nothing", () => {
  const { cwd, base } = repo();
  commit(cwd, "agent/12-x", { "package.json": "{}\n" });
  const dir = handOver(cwd, base, ["agent/12-x"], {
    "pr.json": { slug: "x", body: "b", draft: false },
  });
  const r = recorder();
  assert.throws(
    () =>
      publish(
        "redator",
        {
          GITHUB_REPOSITORY: REPO,
          AGENT_DIR: dir,
          ISSUE: "12",
          BASE_BRANCH: "main",
        },
        r.deps(cwd),
      ),
    /package\.json/,
  );
  assert.equal(r.pushes.length + r.calls.length, 0);
});

test("bundle refs must all match the branch rule before anything is fetched", () => {
  const { cwd, base } = repo();
  commit(cwd, "agent/12-ok", { "content/b.mdx": "b\n" });
  git(cwd, "checkout", "-q", "main");
  commit(cwd, "agent/99-other", { "content/c.mdx": "c\n" });
  const dir = handOver(cwd, base, ["agent/12-ok", "agent/99-other"], {
    "pr.json": { slug: "ok", body: "b", draft: false },
  });
  const r = recorder();
  const env = {
    GITHUB_REPOSITORY: REPO,
    AGENT_DIR: dir,
    ISSUE: "12",
    BASE_BRANCH: "main",
  };
  assert.throws(() => publish("redator", env, r.deps(cwd)), /agent\/99-other/);
  assert.throws(() => git(cwd, "rev-parse", "--verify", "-q", "agent/12-ok"));
  assert.equal(r.pushes.length + r.calls.length, 0);
  // No bundle at all.
  const none = agentDir({ "pr.json": { slug: "ok", body: "b", draft: false } });
  assert.throws(
    () => publish("redator", { ...env, AGENT_DIR: none }, r.deps(cwd)),
    /no git bundle/,
  );
});

test("a failed PR deletes the pushed branch and says so", () => {
  const { cwd, base } = repo();
  commit(cwd, "agent/12-x", { "content/x.mdx": "x\n" });
  const dir = handOver(cwd, base, ["agent/12-x"], {
    "pr.json": { slug: "x", body: "b", draft: false },
  });
  const calls: Call[] = [];
  assert.throws(
    () =>
      publish(
        "redator",
        {
          GITHUB_REPOSITORY: REPO,
          AGENT_DIR: dir,
          ISSUE: "12",
          BASE_BRANCH: "main",
        },
        {
          cwd,
          push: () => {},
          api: (c) => {
            calls.push(c);
            if (c.method === "POST") throw new Error("422 Validation Failed");
          },
        },
      ),
    /deleted the pushed branch agent\/12-x[\s\S]*422/,
  );
  assert.deepEqual(calls[1], {
    method: "DELETE",
    path: `repos/${REPO}/git/refs/heads/agent/12-x`,
  });
});

test("PR bodies may close only the redator's own issue", () => {
  checkClosingRefs("Closes #12", 12);
  assert.throws(() => checkClosingRefs("Closes #12\nfixes #3", 12), /#3/);
  assert.throws(() => checkClosingRefs("Resolves: #9"), /#9/);
});

test("manutencao: PR from this month's branch, issue with the agente label only", () => {
  const { cwd, base } = repo();
  const branch = `agent/manutencao-${MONTH}`;
  commit(cwd, branch, { "content/a.mdx": "b\n" });
  const dir = handOver(cwd, base, [branch], {
    "pr.json": { body: "## Mudanças", draft: false },
    "issue.json": {
      title: "Fonte da tabela saiu do ar",
      body: "detalhes",
      labels: ["aprovada"],
    },
  });
  const r = recorder();
  publish(
    "manutencao",
    { GITHUB_REPOSITORY: REPO, AGENT_DIR: dir, BASE_BRANCH: "main" },
    r.deps(cwd),
  );
  assert.equal(r.pushes[0][1], branch);
  assert.equal(r.calls[0].body?.title, `fix(content): manutenção ${MONTH}`);
  assert.deepEqual(r.calls[1].body, {
    title: "Fonte da tabela saiu do ar",
    body: "detalhes",
    labels: ["agente"],
  });
  assert.ok(
    !issueSchema.safeParse({ title: "-l aprovada x", body: "b" }).success,
  );
});

test("manutencao: last month's branch is refused", () => {
  const { cwd, base } = repo();
  commit(cwd, "agent/manutencao-2000-01", { "content/a.mdx": "b\n" });
  const dir = handOver(cwd, base, ["agent/manutencao-2000-01"], {
    "pr.json": { body: "## Mudanças", draft: false },
  });
  const r = recorder();
  assert.throws(
    () =>
      publish(
        "manutencao",
        { GITHUB_REPOSITORY: REPO, AGENT_DIR: dir, BASE_BRANCH: "main" },
        r.deps(cwd),
      ),
    /manutencao-2000-01/,
  );
  assert.equal(r.pushes.length + r.calls.length, 0);
});

test("manutencao: nothing written means nothing published", () => {
  const r = recorder();
  const done = publish(
    "manutencao",
    { GITHUB_REPOSITORY: REPO, AGENT_DIR: agentDir({}) },
    r.deps(),
  );
  assert.deepEqual(done, ["nothing to publish"]);
});

test("parseOutput names the file and the problem", () => {
  assert.throws(
    () =>
      parseOutput(
        reviewSchema,
        JSON.stringify({ event: "APPROVE" }),
        "review.json",
      ),
    /review\.json: .*event/s,
  );
});

// The publish job runs it from the trusted checkout with plain node.
test("publish.ts runs with plain node and fails closed on bad input", () => {
  const dir = agentDir({ "pitches.json": [1, 2, 3, 4, 5, 6].map(pitch) });
  const run = spawnSync(process.execPath, ["scripts/publish.ts", "pauteiro"], {
    encoding: "utf8",
    // No NODE_OPTIONS: tsx's loader must not help.
    env: {
      NODE_ENV: "test",
      PATH: process.env.PATH,
      GITHUB_REPOSITORY: REPO,
      AGENT_DIR: dir,
    },
  });
  assert.equal(run.status, 1, run.stderr);
  assert.match(
    run.stderr,
    /publish pauteiro: validation failed: pitches\.json/,
  );
});

test("slugs are lowercase words joined by single hyphens", () => {
  const parse = (slug: string) =>
    redatorPrSchema.safeParse({ slug, body: "b", draft: false }).success;
  for (const ok of ["x", "como-juntar-milhas", "lisboa-2027", "a".repeat(60)])
    assert.ok(parse(ok), ok);
  for (const bad of [
    "",
    "-x",
    "x-",
    "x--y",
    "--",
    "-",
    "Como",
    "x_y",
    "a".repeat(61),
  ])
    assert.ok(!parse(bad), bad);
});

const COVER = {
  prompt: "A still life of a passport, a map and a cup of coffee in warm light",
  alt: "Passaporte, mapa e xícara de café sobre uma mesa ao sol",
};
const parseCover = (cover: unknown) =>
  redatorPrSchema.safeParse({ slug: "x", body: "b", draft: false, cover })
    .success;

test("redator pr.json accepts a valid cover and no cover", () => {
  assert.ok(parseCover(COVER));
  assert.ok(parseCover(undefined));
  const raw = JSON.stringify({ slug: "x", body: "b", draft: false });
  assert.equal(parseOutput(redatorPrSchema, raw, "pr.json").cover, undefined);
});

test("redator pr.json defaults draft to false and still checks its type", () => {
  const parse = (o: object) =>
    parseOutput(redatorPrSchema, JSON.stringify(o), "pr.json");
  assert.equal(parse({ slug: "x", body: "b" }).draft, false);
  assert.equal(parse({ slug: "x", body: "b", draft: true }).draft, true);
  assert.throws(
    () => parse({ slug: "x", body: "b", draft: "yes" }),
    PublishError,
  );
});

test("redator cover refuses unsafe prompts and bad alt", () => {
  assert.ok(!parseCover({ ...COVER, prompt: `${COVER.prompt} https://x.io` }));
  assert.ok(!parseCover({ ...COVER, prompt: `${COVER.prompt} HTTP` }));
  assert.ok(!parseCover({ ...COVER, prompt: `${COVER.prompt} a@b` }));
  assert.ok(!parseCover({ ...COVER, prompt: `${COVER.prompt}\nmore` }));
  assert.ok(!parseCover({ ...COVER, prompt: `${COVER.prompt}\rmore` }));
  assert.ok(!parseCover({ ...COVER, prompt: "a".repeat(401) }));
  assert.ok(!parseCover({ ...COVER, prompt: "a".repeat(9) }));
  assert.ok(parseCover({ ...COVER, prompt: "a".repeat(400) }));
  assert.ok(!parseCover({ ...COVER, alt: "a".repeat(9) }));
  assert.ok(!parseCover({ ...COVER, alt: "a".repeat(161) }));
  assert.ok(!parseCover({ ...COVER, extra: 1 }));
  assert.ok(coverPromptSchema.safeParse(COVER.prompt).success);
});

// The cover: untrusted bytes from the image service, checked, re-encoded and
// added by publish as one commit of its own on top of the agent's verified
// commits.
const BOT_ID = "123456";
const COVER_PATH = "public/ilustracoes/posts/como-juntar.jpg";

async function jpeg(width = 1200, height = 900): Promise<Buffer> {
  return sharp({
    create: {
      width,
      height,
      channels: 3,
      background: { r: 200, g: 120, b: 40 },
    },
  })
    .withExif({ IFD0: { Copyright: "leak", Artist: "someone" } })
    .jpeg({ quality: 90 })
    .toBuffer();
}

function coverFile(bytes: Buffer): string {
  const dir = mkdtempSync(join(tmpdir(), "cover-"));
  writeFileSync(join(dir, "cover.jpg"), bytes);
  return join(dir, "cover.jpg");
}

// An agent branch handed over as a bundle, plus the env for publish.
function redatorRun(
  extra: Record<string, string> = {},
  post = "content/guias/como-juntar.mdx",
) {
  const { cwd, base } = repo();
  commit(cwd, "agent/12-como-juntar", { [post]: "x\n" });
  const tip = git(cwd, "rev-parse", "agent/12-como-juntar");
  const dir = handOver(cwd, base, ["agent/12-como-juntar"], {
    "pr.json": { slug: "como-juntar", body: "corpo", draft: true },
  });
  const env = {
    GITHUB_REPOSITORY: REPO,
    AGENT_DIR: dir,
    ISSUE: "12",
    BASE_BRANCH: "main",
    BOT_ID,
    ...extra,
  };
  return { cwd, base, tip, env };
}

test("checkCover: JPEG magic bytes only, at most 2 MB", () => {
  const png = Buffer.from("89504e470d0a1a0a0000000d49484452", "hex");
  assert.throws(() => checkCover(png), /not a JPEG/);
  assert.throws(() => checkCover(Buffer.alloc(0)), /not a JPEG/);
  const big = Buffer.alloc(3 * 1024 * 1024);
  big.set([0xff, 0xd8, 0xff]);
  assert.throws(() => checkCover(big), /2 MB/);
  const ok = Buffer.alloc(100);
  ok.set([0xff, 0xd8, 0xff, 0xe0]);
  checkCover(ok);
});

test("redator: a valid cover becomes one bot commit on top of the agent's", async () => {
  const { cwd, tip, env } = redatorRun({
    COVER_FILE: coverFile(await jpeg()),
  });
  const r = recorder();
  const done = publish("redator", env, r.deps(cwd));
  const head = git(cwd, "rev-parse", "agent/12-como-juntar");
  assert.notEqual(head, tip);
  assert.deepEqual(r.pushes, [[head, "agent/12-como-juntar"]]);
  assert.equal(git(cwd, "rev-parse", `${head}^`), tip);
  assert.equal(git(cwd, "rev-list", "--count", `${tip}..${head}`), "1");
  assert.equal(
    git(cwd, "diff", "--name-only", tip, head),
    "public/ilustracoes/posts/como-juntar.jpg",
  );
  assert.equal(
    git(cwd, "log", "-1", "--format=%an <%ae>|%cn <%ce>|%s", head),
    `letsgo-blog-bot[bot] <${BOT_ID}+letsgo-blog-bot[bot]@users.noreply.github.com>|` +
      `letsgo-blog-bot[bot] <${BOT_ID}+letsgo-blog-bot[bot]@users.noreply.github.com>|` +
      "chore(content): add the cover for como-juntar",
  );
  const bytes = execFileSync("git", ["show", `${head}:${COVER_PATH}`], {
    cwd,
    maxBuffer: 8 * 1024 * 1024,
  });
  assert.ok(bytes.length <= 400 * 1024, `${bytes.length} bytes`);
  const meta = await sharp(bytes).metadata();
  assert.equal(meta.format, "jpeg");
  assert.equal(meta.width, 1024);
  assert.equal(meta.height, 1024);
  assert.equal(meta.exif, undefined, "metadata stripped");
  assert.ok(
    done.some((d) => d.includes(COVER_PATH)),
    done.join("\n"),
  );
  // The publish checkout itself is untouched.
  assert.ok(!existsSync(join(cwd, COVER_PATH)));
  assert.equal(git(cwd, "status", "--porcelain"), "");
});

test("redator: without COVER_FILE the agent's head is pushed unchanged, silently", () => {
  const { cwd, tip, env } = redatorRun();
  const r = recorder();
  const done = publish("redator", env, r.deps(cwd));
  assert.deepEqual(r.pushes, [[tip, "agent/12-como-juntar"]]);
  assert.equal(git(cwd, "rev-parse", "agent/12-como-juntar"), tip);
  assert.ok(!done.some((d) => /cover/.test(d)), done.join("\n"));
  assert.doesNotMatch(String(r.calls[0]?.body?.body), /## Capa/);
});

// The cover job ran (COVER_FILE is set) but made no image: no Cloudflare
// secrets, a failed generation, a timeout. The PR still opens; the summary
// and the PR body say why CI will be red on the cover test.
test("redator: a cover job that made no image is named in the summary and the PR", () => {
  const { cwd, tip, env } = redatorRun({
    COVER_FILE: "/nonexistent/cover.jpg",
  });
  const r = recorder();
  const done = publish("redator", env, r.deps(cwd));
  assert.deepEqual(r.pushes, [[tip, "agent/12-como-juntar"]]);
  assert.equal(git(cwd, "rev-parse", "agent/12-como-juntar"), tip);
  assert.ok(
    done.includes(
      "warning: no cover: the cover job made no image (see its log)",
    ),
    done.join("\n"),
  );
  assert.equal(r.calls.length, 1, "the PR is still opened");
  assert.equal(r.calls[0]?.body?.body, `Closes #12\n\ncorpo\n\n${COVER_NOTE}`);
});

test("redator: the cover needs the post file named by the slug in the branch", async () => {
  // A post under another name: no cover, a warning, the PR still opens.
  const wrong = redatorRun(
    { COVER_FILE: coverFile(await jpeg()) },
    "content/guias/outro-post.mdx",
  );
  let r = recorder();
  let done = publish("redator", wrong.env, r.deps(wrong.cwd));
  assert.deepEqual(r.pushes, [[wrong.tip, "agent/12-como-juntar"]]);
  assert.equal(git(wrong.cwd, "rev-parse", "agent/12-como-juntar"), wrong.tip);
  assert.ok(
    done.includes(
      "warning: no cover: no post file content/(guias|noticias)/como-juntar.mdx in the branch",
    ),
    done.join("\n"),
  );
  assert.equal(r.calls.length, 1, "the PR is still opened");
  assert.match(String(r.calls[0]?.body?.body), /## Capa/);

  // A news post with the slug's name gets its cover.
  const news = redatorRun(
    { COVER_FILE: coverFile(await jpeg()) },
    "content/noticias/como-juntar.mdx",
  );
  r = recorder();
  done = publish("redator", news.env, r.deps(news.cwd));
  const head = git(news.cwd, "rev-parse", "agent/12-como-juntar");
  assert.notEqual(head, news.tip);
  assert.deepEqual(r.pushes, [[head, "agent/12-como-juntar"]]);
  assert.ok(
    done.some((d) => d.includes(COVER_PATH)),
    done.join("\n"),
  );
  assert.doesNotMatch(String(r.calls[0]?.body?.body), /## Capa/);
});

test("redator: a refused cover still publishes, with a warning", async () => {
  const png = await sharp({
    create: { width: 64, height: 64, channels: 3, background: "#fff" },
  })
    .png()
    .toBuffer();
  const big = Buffer.alloc(3 * 1024 * 1024);
  big.set([0xff, 0xd8, 0xff]);
  // JPEG magic but not a decodable image.
  const junk = Buffer.concat([
    Buffer.from([0xff, 0xd8, 0xff]),
    Buffer.alloc(64),
  ]);
  const cases: [Record<string, string>, RegExp][] = [
    [{ COVER_FILE: coverFile(png) }, /not a JPEG/],
    [{ COVER_FILE: coverFile(big) }, /2 MB/],
    [{ COVER_FILE: coverFile(junk) }, /re-encode/],
    [{ COVER_FILE: coverFile(await jpeg()), BOT_ID: "" }, /BOT_ID/],
  ];
  for (const [extra, reason] of cases) {
    const { cwd, tip, env } = redatorRun(extra);
    const r = recorder();
    const done = publish("redator", env, r.deps(cwd));
    assert.deepEqual(r.pushes, [[tip, "agent/12-como-juntar"]]);
    assert.equal(git(cwd, "rev-parse", "agent/12-como-juntar"), tip);
    assert.equal(r.calls.length, 1, "the PR is still opened");
    assert.ok(String(r.calls[0]?.body?.body).endsWith(COVER_NOTE));
    const warning = done.find((d) => d.startsWith("warning: no cover"));
    assert.ok(warning, done.join("\n"));
    assert.match(warning, reason);
  }
});

test("addCover never replaces a cover the branch already has", async () => {
  const { cwd } = repo();
  const file = coverFile(await jpeg());
  commit(cwd, "agent/12-como-juntar", {
    "content/guias/como-juntar.mdx": "x\n",
    [COVER_PATH]: "hand-made\n",
  });
  const tip = git(cwd, "rev-parse", "HEAD");
  git(cwd, "checkout", "-q", "main");
  assert.throws(
    () => addCover("agent/12-como-juntar", "como-juntar", file, BOT_ID, cwd),
    /already has/,
  );
  assert.equal(git(cwd, "rev-parse", "agent/12-como-juntar"), tip);
});

// The re-encoded size limit (400 KB by default) is a parameter, so the
// refusal is tested without depending on how an image happens to encode.
test("addCover refuses a re-encoded image over the size limit", async () => {
  const { cwd } = repo();
  const file = coverFile(await jpeg());
  commit(cwd, "agent/12-como-juntar", { "content/guias/c.mdx": "c\n" });
  const tip = git(cwd, "rev-parse", "HEAD");
  git(cwd, "checkout", "-q", "main");
  assert.throws(
    () =>
      addCover("agent/12-como-juntar", "como-juntar", file, BOT_ID, cwd, 1024),
    /larger than 1 KB/,
  );
  assert.equal(git(cwd, "rev-parse", "agent/12-como-juntar"), tip);
});

const skipEnv = (dir: string) => ({
  GITHUB_REPOSITORY: REPO,
  AGENT_DIR: dir,
  ISSUE: "34",
  BASE_BRANCH: "main",
});

test("redator: skip.json comments the reason and takes the issue out of the queue", () => {
  const r = recorder();
  const dir = agentDir({
    "skip.json": { reason: "Nenhuma fonte oficial abriu. Falei com @alguem." },
  });
  const done = publish("redator", skipEnv(dir), r.deps());
  assert.equal(r.pushes.length, 0);
  assert.deepEqual(
    r.calls.map((c) => `${c.method} ${c.path}`),
    [
      `POST repos/${REPO}/issues/34/comments`,
      `DELETE repos/${REPO}/issues/34/labels/aprovada`,
    ],
  );
  const body = String(r.calls[0].body?.body);
  assert.ok(body.startsWith("**O redator não escreveu esta pauta.**"));
  assert.ok(body.endsWith(SKIP_NOTE));
  assert.ok(!body.includes(" @alguem"), "mentions are neutralised");
  assert.ok(done.some((l) => l.includes("skipped issue #34")));
});

test("redator: neither pr.json nor skip.json fails with a clear message", () => {
  const r = recorder();
  const dir = agentDir({});
  assert.throws(
    () => publish("redator", skipEnv(dir), r.deps()),
    /pr\.json missing \(and no skip\.json\)/,
  );
  assert.equal(r.pushes.length + r.calls.length, 0);
});

test("redator: pr.json and skip.json together publish nothing", () => {
  const r = recorder();
  const dir = agentDir({
    "pr.json": { slug: "x", body: "Closes #34", draft: false },
    "skip.json": { reason: "desisti" },
  });
  assert.throws(
    () => publish("redator", skipEnv(dir), r.deps()),
    /both pr\.json and skip\.json/,
  );
  assert.equal(r.pushes.length + r.calls.length, 0);
});

test("redator skip.json: strict, non-empty, at most 4000 characters", () => {
  const ok = (o: unknown) => redatorSkipSchema.safeParse(o).success;
  assert.ok(ok({ reason: "Sem fonte oficial." }));
  assert.ok(!ok({ reason: "" }));
  assert.ok(!ok({ reason: "x".repeat(4001) }));
  assert.ok(!ok({ reason: "ok", extra: 1 }));
  assert.ok(!ok({ reason: "bell\u0007" }));
});
