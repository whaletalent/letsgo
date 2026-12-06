// Static checks on the agent workflows: permissions, limits, tool allow-lists
// and the rules that keep secrets and PR code apart. No workflow runs here.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { parse } from "yaml";

type Step = {
  id?: string;
  name?: string;
  if?: string;
  uses?: string;
  run?: string;
  with?: Record<string, unknown>;
  env?: Record<string, string>;
};
type Job = {
  if?: string;
  "timeout-minutes"?: number;
  permissions?: Record<string, string>;
  steps: Step[];
};
type Workflow = {
  on: Record<string, unknown>;
  permissions: Record<string, string>;
  concurrency: unknown;
  jobs: Record<string, Job>;
};

const read = (name: string) =>
  readFileSync(`.github/workflows/${name}.yml`, "utf8");
const load = (name: string) => parse(read(name)) as Workflow;
const steps = (wf: Workflow) => Object.values(wf.jobs).flatMap((j) => j.steps);

const NARROW_GIT = [
  "Bash(git checkout -b agent/*)",
  "Bash(git switch -c agent/*)",
  "Bash(git add *)",
  "Bash(git commit *)",
  "Bash(git status*)",
  "Bash(git diff*)",
  "Bash(git log*)",
  "Bash(git push -u origin agent/*)",
];

const AGENTS = {
  pauteiro: {
    maxTurns: 15,
    allowed: [
      "Read",
      "Bash(gh issue create:*)",
      "Bash(gh issue list:*)",
      "WebSearch",
    ],
  },
  redator: {
    maxTurns: 35,
    allowed: [
      "Read",
      "Write(/content/**)",
      "Write(/data/**)",
      "Edit(/content/**)",
      "Edit(/data/**)",
      "Grep",
      "Glob",
      "WebFetch",
      ...NARROW_GIT,
      "Bash(gh pr create:*)",
      "Bash(gh issue edit:*)",
      "Bash(npm run content:check:*)",
    ],
  },
  checador: {
    maxTurns: 20,
    allowed: [
      "Read",
      "Grep",
      "WebFetch",
      "Bash(gh pr diff:*)",
      "Bash(gh pr review:*)",
      "Bash(gh pr comment:*)",
      "Bash(gh pr edit:*)",
    ],
  },
  manutencao: {
    maxTurns: 20,
    allowed: [
      "Read",
      "Edit(/content/**)",
      "Edit(/data/**)",
      "Grep",
      "Glob",
      "WebFetch",
      ...NARROW_GIT,
      "Bash(gh pr create:*)",
      "Bash(gh issue create:*)",
      "Bash(npm run content:check:*)",
    ],
  },
} as const;

const settingsDeny = (
  JSON.parse(readFileSync(".claude/settings.json", "utf8")) as {
    permissions: { deny: string[] };
  }
).permissions.deny;

// Splits claude_args like the action does (shell-style quoting), enough for
// the flags used here.
function argv(args: string): string[] {
  const out: string[] = [];
  for (const m of args.matchAll(/"([^"]*)"|'([^']*)'|(\S+)/g))
    out.push(m[1] ?? m[2] ?? m[3]);
  return out;
}
function flag(args: string[], name: string): string[] {
  const values: string[] = [];
  args.forEach((a, i) => {
    if (a === name && i + 1 < args.length) values.push(args[i + 1]);
  });
  return values;
}
const list = (values: string[]) =>
  values.flatMap((v) => v.split(",")).map((t) => t.trim());

function claudeStep(wf: Workflow): Step {
  const found = steps(wf).filter((s) =>
    s.uses?.startsWith("anthropics/claude-code-action@"),
  );
  assert.equal(found.length, 1, "exactly one claude-code-action step");
  return found[0];
}

const ALL = ["pauteiro", "redator", "checador", "manutencao", "relatorio"];

for (const [name, spec] of Object.entries(AGENTS)) {
  test(`${name}: agent step limits and allow-list`, () => {
    const wf = load(name);
    const step = claudeStep(wf);
    assert.equal(step.id, "claude");
    assert.equal(step.uses, "anthropics/claude-code-action@v1");
    const w = step.with ?? {};
    assert.equal(
      w.claude_code_oauth_token,
      "${{ secrets.CLAUDE_CODE_OAUTH_TOKEN }}",
    );
    assert.equal(w.github_token, "${{ steps.app.outputs.token }}");
    assert.match(String(w.prompt), new RegExp(`Use the ${name} subagent`));
    assert.doesNotMatch(String(w.prompt), /secrets\./);

    const args = argv(String(w.claude_args));
    assert.deepEqual(flag(args, "--max-turns"), [String(spec.maxTurns)]);
    assert.ok(args.includes("--strict-mcp-config"));
    assert.deepEqual(flag(args, "--permission-mode"), ["default"]);
    assert.deepEqual(list(flag(args, "--allowedTools")), [...spec.allowed]);
    assert.deepEqual(list(flag(args, "--disallowedTools")), settingsDeny);
    assert.ok(!list(flag(args, "--allowedTools")).includes("Bash(git:*)"));
    assert.ok(!list(flag(args, "--allowedTools")).includes("Bash"));
  });

  test(`${name}: bot identity and usage log`, () => {
    const wf = load(name);
    const step = claudeStep(wf);
    assert.equal(step.with?.bot_name, "letsgo-bot[bot]");
    assert.equal(step.with?.bot_id, "${{ steps.identity.outputs.id }}");
    const all = steps(wf);
    const identity = all.find((s) => s.id === "identity");
    assert.ok(identity?.run?.includes("/users/letsgo-bot%5Bbot%5D"));
    assert.ok(identity?.run?.includes("git config user.name"));
    assert.ok(identity?.run?.includes("git config user.email"));
    const usage = all.find((s) => s.run?.includes("scripts/usage-summary.ts"));
    assert.ok(usage, "usage summary step");
    assert.equal(usage.if, "always()");
    assert.equal(
      usage.env?.EXECUTION_FILE,
      "${{ steps.claude.outputs.execution_file }}",
    );
    assert.ok(all.indexOf(usage) > all.indexOf(step));
  });

  test(`${name}: App token scoped to this repository`, () => {
    const wf = load(name);
    const app = steps(wf).find((s) => s.id === "app");
    assert.equal(app?.uses, "actions/create-github-app-token@v2");
    assert.equal(app?.with?.["app-id"], "${{ secrets.LETSGO_APP_ID }}");
    assert.equal(
      app?.with?.["private-key"],
      "${{ secrets.LETSGO_APP_PRIVATE_KEY }}",
    );
    assert.equal(
      app?.with?.repositories,
      "${{ github.event.repository.name }}",
    );
  });
}

for (const name of ALL) {
  test(`${name}: top-level permissions, timeout, concurrency, no schedule`, () => {
    const wf = load(name);
    assert.deepEqual(wf.permissions, { contents: "read" });
    for (const job of Object.values(wf.jobs))
      assert.equal(job["timeout-minutes"], 30);
    const group =
      typeof wf.concurrency === "string"
        ? wf.concurrency
        : (wf.concurrency as { group: string }).group;
    assert.equal(group, `agent-${name}`);
    assert.ok(!("schedule" in wf.on), "schedules come later");
  });

  test(`${name}: no bypass, no expressions inside run blocks`, () => {
    const text = read(name);
    assert.doesNotMatch(text, /bypassPermissions/);
    assert.doesNotMatch(text, /dangerously/);
    for (const s of steps(load(name)))
      if (s.run)
        assert.doesNotMatch(s.run, /\$\{\{/, `expression in run: ${s.name}`);
  });

  test(`${name}: secrets only where they belong`, () => {
    for (const s of steps(load(name))) {
      for (const [k, v] of Object.entries(s.env ?? {})) {
        if (!String(v).includes("secrets.")) continue;
        assert.fail(`secret in env ${k} of step ${s.name ?? s.id}`);
      }
      for (const [k, v] of Object.entries(s.with ?? {})) {
        if (!String(v).includes("secrets.")) continue;
        assert.ok(
          ["app-id", "private-key", "claude_code_oauth_token"].includes(k),
          `secret in input ${k}`,
        );
      }
    }
  });
}

test("checkouts: credentials only in jobs that push", () => {
  for (const name of ALL) {
    for (const s of steps(load(name))) {
      if (!s.uses?.startsWith("actions/checkout@")) continue;
      if (name === "redator" || name === "manutencao")
        assert.equal(s.with?.token, "${{ steps.app.outputs.token }}");
      else {
        assert.equal(s.with?.["persist-credentials"], false);
        assert.equal(s.with?.token, undefined);
      }
    }
  }
});

test("checador runs no PR code", () => {
  const wf = load("checador");
  const pr = wf.on.pull_request as { types: string[]; paths: string[] };
  assert.deepEqual(pr.types, ["opened", "synchronize", "ready_for_review"]);
  assert.deepEqual(pr.paths, ["content/**", "data/**"]);
  assert.deepEqual(Object.keys(wf.on), ["pull_request"]);
  const [job] = Object.values(wf.jobs);
  assert.equal(
    job.if,
    "github.event.pull_request.head.repo.full_name == github.repository && (startsWith(github.head_ref, 'agent/') || github.event.pull_request.user.login == 'letsgo-bot[bot]')",
  );
  const checkouts = job.steps.filter((s) =>
    s.uses?.startsWith("actions/checkout@"),
  );
  assert.equal(checkouts.length, 1);
  assert.equal(
    checkouts[0].with?.ref,
    "${{ github.event.pull_request.base.sha }}",
  );
  const text = read("checador");
  assert.doesNotMatch(text, /pull_request\.head\.sha|head_ref\s*}}.*ref:/);
  assert.doesNotMatch(text, /pull_request_target/);
  assert.match(
    text,
    /gh pr view "\$PR" --repo "\$GITHUB_REPOSITORY" --json body/,
  );
  assert.match(text, /fetch-sources\.ts --file/);
  assert.ok(text.trimStart().startsWith("#"), "explaining comment at the top");
});

test("redator: queue order, pinned issue and rollback", () => {
  const all = steps(load("redator"));
  const idx = (re: RegExp) => all.findIndex((s) => re.test(s.run ?? ""));
  const cap = idx(/scripts\/guards\/pr-cap\.ts/);
  const next = idx(/scripts\/queue\/next-approved\.ts/);
  const pin = idx(/untrusted_issue_text/);
  const label = idx(/--add-label em-redacao/);
  const agent = all.findIndex((s) => s.id === "claude");
  assert.ok(
    cap >= 0 && cap < next && next < pin && pin < label && label < agent,
  );
  assert.match(all[pin].run ?? "", /JSON\.stringify/);
  assert.match(all[pin].run ?? "", /--json title,body/);
  const prompt = String(all[agent].with?.prompt);
  assert.match(prompt, /\.agent\/issue\.json/);
  assert.match(
    prompt,
    /agent\/\$\{\{ steps\.next\.outputs\.number \}\}-<slug>/,
  );
  const rollback = all.find((s) =>
    /--remove-label em-redacao/.test(s.run ?? ""),
  );
  assert.ok(rollback);
  assert.match(String(rollback.if), /failure\(\)/);
});

test("manutencao: build, lychee, stale data, last month's posts", () => {
  const all = steps(load("manutencao"));
  const text = read("manutencao");
  const at = (re: RegExp) =>
    all.findIndex((s) => re.test(s.run ?? "") || re.test(s.uses ?? ""));
  const build = at(/npm run build/);
  const lychee = at(/lychee/);
  const stale = at(/context\/stale-data\.ts/);
  const posts = at(/last-month/);
  const agent = all.findIndex((s) => s.id === "claude");
  assert.ok(
    build >= 0 &&
      build < lychee &&
      lychee < stale &&
      stale < posts &&
      posts < agent,
  );
  // lychee-action passes `format` to lychee as --format.
  assert.match(text, /--format json|\bformat: json/);
  assert.match(text, /\.agent\/lychee\.json/);
});

test("relatorio: no AI, skips quietly without the CSV", () => {
  const text = read("relatorio");
  assert.doesNotMatch(text, /claude-code-action/);
  assert.match(text, /scripts\/report\.ts reports\/search-console\.csv/);
  assert.match(text, /--label relatorio/);
  assert.match(text, /--body-file/);
  assert.match(text, /GITHUB_STEP_SUMMARY/);
});

test("ci runs actionlint pinned to a version", () => {
  const text = readFileSync(".github/workflows/ci.yml", "utf8");
  assert.match(text, /actionlint/);
  assert.match(text, /1\.7\.12/);
});
