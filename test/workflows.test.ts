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
  "Bash(git diff)",
  "Bash(git diff --stat*)",
  "Bash(git diff --name-only*)",
  "Bash(git log --oneline*)",
  "Bash(git push -u origin agent/*)",
];

const ISSUE = "${{ steps.next.outputs.number }}";
const PR = "${{ github.event.pull_request.number }}";

const AGENTS = {
  pauteiro: {
    maxTurns: 15,
    allowed: [
      "Read(./**)",
      "Write(./.agent/**)",
      "Edit(./.agent/**)",
      "Bash(gh issue create --label pauta-proposta --label agente --title * --body-file .agent/pitch.md)",
      "Bash(gh issue list:*)",
      "WebSearch",
    ],
  },
  redator: {
    maxTurns: 35,
    allowed: [
      "Read(./**)",
      "Write(./content/**)",
      "Write(./data/**)",
      "Write(./.agent/**)",
      "Edit(./content/**)",
      "Edit(./data/**)",
      "Edit(./.agent/**)",
      "WebFetch",
      ...NARROW_GIT,
      "Bash(gh pr create --title * --body-file .agent/pr-body.md)",
      "Bash(gh pr create --title * --body-file .agent/pr-body.md --draft)",
      `Bash(gh issue edit ${ISSUE} --add-label em-redacao)`,
      `Bash(gh issue edit ${ISSUE} --remove-label em-redacao)`,
      "Bash(npm run content:check:*)",
    ],
  },
  checador: {
    maxTurns: 20,
    allowed: [
      "Read(./**)",
      "Write(./.agent/**)",
      "Edit(./.agent/**)",
      "WebFetch",
      `Bash(gh pr diff ${PR})`,
      `Bash(gh pr review ${PR} --comment --body-file .agent/review.md)`,
      `Bash(gh pr review ${PR} --request-changes --body-file .agent/review.md)`,
      `Bash(gh pr comment ${PR} --body-file .agent/comment.md)`,
      `Bash(gh pr edit ${PR} --add-label checado)`,
    ],
  },
  manutencao: {
    maxTurns: 20,
    allowed: [
      "Read(./**)",
      "Write(./.agent/**)",
      "Edit(./content/**)",
      "Edit(./data/**)",
      "Edit(./.agent/**)",
      "WebFetch",
      ...NARROW_GIT,
      "Bash(gh pr create --title * --body-file .agent/pr-body.md)",
      "Bash(gh issue create --label agente --title * --body-file .agent/issue.md)",
      "Bash(npm run content:check:*)",
    ],
  },
} as const;

// Denies the workflows add on top of .claude/settings.json. They would get in
// the way of people working locally (reading /tmp or ~/.claude, cat, echo,
// command substitution), so they live only in the CI sessions.
const CI_ONLY_DENY = [
  "Read(//tmp/**)",
  "Read(~/.*)",
  "Read(~/.*/**)",
  "Bash(*$(*)",
  "Bash(*`*)",
  "Bash(*${*)",
  "Bash(*$*TOKEN*)",
  "Bash(*$HOME*)",
  "Bash(*~/*)",
  "Bash(*/proc/*)",
  "Bash(*/sys/*)",
  "Bash(*/_temp/*)",
  // Shell unescaping (`/pr\oc`, `.agent/../..`) would sidestep the path
  // denies. In a rule, `\\` is a literal backslash (`\*` a literal star).
  "Bash(*../*)",
  "Bash(*\\\\*)",
  "Bash(env*)",
  "Bash(printenv*)",
  "Bash(set)",
  "Bash(export*)",
  "Bash(declare*)",
  "Bash(cat *)",
  "Bash(echo *)",
  "Bash(printf *)",
  "Bash(head *)",
  "Bash(tail *)",
  "Bash(grep *)",
  "Bash(git commit *-F*)",
  "Bash(git commit *--file*)",
  "Bash(git commit *--template*)",
  "Bash(*--body-file /*)",
  // Flag smuggling through the title's `*`: any flag between --title and
  // --body-file, short or = forms, a stray .git path, a third label.
  "Bash(*--title * -* --body-file*)",
  "Bash(* -F *)",
  "Bash(*.git/*)",
  "Bash(* -l *)",
  "Bash(*--label=*)",
  "Bash(*--label*--label*--label*)",
  "Bash(*--label aprovada*)",
  "Bash(*--add-label aprovada*)",
];

// Per agent, on top of CI_ONLY_DENY: labels the agent never sets. Only
// pauteiro's documented form uses two --label flags.
const AGENT_DENY: Record<keyof typeof AGENTS, string[]> = {
  pauteiro: ["Bash(*--label checado*)"],
  redator: [
    "Bash(*--label*--label*)",
    "Bash(*--label pauta-proposta*)",
    "Bash(*--label checado*)",
  ],
  checador: ["Bash(*--label*--label*)", "Bash(*--label pauta-proposta*)"],
  manutencao: [
    "Bash(*--label*--label*)",
    "Bash(*--label pauta-proposta*)",
    "Bash(*--label checado*)",
  ],
};

// Denies that .claude/settings.json must hold (mirrored from the workflows).
const SETTINGS_MUST_DENY = [
  "Read(./.git/**)",
  "Read(//proc/**)",
  "Read(//sys/**)",
  "Read(//home/runner/work/_temp/**)",
  "Read(//home/runner/work/_actions/**)",
  "Bash(*--output*)",
  "Bash(*--ext-diff*)",
  "Bash(*--textconv*)",
  "Bash(*--body-file*--body-file*)",
  "Bash(*--body-file=*)",
];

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
    const w = step.with ?? {};
    assert.equal(
      w.claude_code_oauth_token,
      "${{ secrets.CLAUDE_CODE_OAUTH_TOKEN }}",
    );
    assert.equal(w.github_token, "${{ steps.app.outputs.token }}");
    // The whole session runs as the agent, so --max-turns bounds all its work.
    assert.doesNotMatch(String(w.prompt), /subagent/i);
    assert.doesNotMatch(String(w.prompt), /secrets\./);

    const args = argv(String(w.claude_args));
    assert.deepEqual(flag(args, "--agent"), [name]);
    assert.deepEqual(flag(args, "--max-turns"), [String(spec.maxTurns)]);
    assert.ok(args.includes("--strict-mcp-config"));
    assert.deepEqual(flag(args, "--permission-mode"), ["default"]);
    const allowed = list(flag(args, "--allowedTools"));
    assert.deepEqual(allowed, [...spec.allowed]);
    assert.deepEqual(list(flag(args, "--disallowedTools")), [
      ...settingsDeny,
      ...CI_ONLY_DENY,
      ...AGENT_DENY[name as keyof typeof AGENTS],
    ]);
    for (const bare of [
      "Bash",
      "Bash(git:*)",
      "Read",
      "Grep",
      "Glob",
      "Write",
      "Edit",
    ])
      assert.ok(!allowed.includes(bare), `no bare ${bare}`);
    assert.ok(!allowed.some((t) => /^Bash\(git (diff|log)\*\)$/.test(t)));
  });

  test(`${name}: credentials and reads locked down`, () => {
    const step = claudeStep(load(name));
    // allowed_bots makes the action use a credential helper, so the token
    // never lands in .git/config.
    assert.equal(step.with?.allowed_bots, "letsgo-bot");
    assert.deepEqual(JSON.parse(String(step.with?.settings)), {
      permissions: { blockReadsOutsideWorkingDirectories: true },
    });
    assert.equal(step.env?.CLAUDE_CODE_SUBPROCESS_ENV_SCRUB, "1");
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
    const usage = all.find((s) => s.name === "Usage summary");
    assert.ok(usage, "usage summary step");
    assert.equal(usage.if, "always() && steps.claude.outcome != 'skipped'");
    // Runs a copy taken before the agent, with plain node: nothing the agent
    // could have written runs after it.
    assert.equal(
      usage.run,
      'node "$RUNNER_TEMP/agent-tools/usage-summary.ts" "$EXECUTION_FILE" >> "$GITHUB_STEP_SUMMARY"',
    );
    const copy = all.findIndex((s) =>
      /cp scripts\/usage-summary\.ts "\$RUNNER_TEMP\/agent-tools\/"/.test(
        s.run ?? "",
      ),
    );
    assert.ok(copy >= 0 && copy < all.indexOf(step), "copy before the agent");
    assert.equal(
      usage.env?.EXECUTION_FILE,
      "${{ steps.claude.outputs.execution_file }}",
    );
    assert.ok(all.indexOf(usage) > all.indexOf(step));
  });

  test(`${name}: App token scoped to this repository`, () => {
    const wf = load(name);
    const app = steps(wf).find((s) => s.id === "app");
    assert.match(
      String(app?.uses),
      /^actions\/create-github-app-token@[0-9a-f]{40}$/,
    );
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
    assert.equal(
      group,
      name === "checador"
        ? "agent-checador-${{ github.event.pull_request.number }}"
        : `agent-${name}`,
    );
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
    "github.event.pull_request.head.repo.full_name == github.repository && (startsWith(github.head_ref, 'agent/') || github.event.pull_request.user.login == 'letsgo-bot[bot]') && !github.event.pull_request.draft",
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
  // Also when the agent ends without a PR, not only on failure.
  assert.equal(rollback.if, "always() && steps.label.outcome == 'success'");
  assert.match(String(rollback.run), /headRefName/);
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
  assert.match(
    text,
    /scripts\/report\.ts reports\/pages\.csv reports\/queries\.csv/,
  );
  assert.match(text, /--label relatorio/);
  assert.match(text, /--body-file/);
  assert.match(text, /GITHUB_STEP_SUMMARY/);
});

test("ci runs actionlint pinned to a version and digest", () => {
  const text = readFileSync(".github/workflows/ci.yml", "utf8");
  assert.match(text, /rhysd\/actionlint:1\.7\.12@sha256:[0-9a-f]{64}/);
});

test("third-party actions are pinned to commit SHAs", () => {
  for (const name of ALL) {
    for (const line of read(name).split("\n")) {
      const m = line.match(/uses:\s*(\S+)@(\S+)(.*)$/);
      if (
        !m ||
        m[1].startsWith("actions/checkout") ||
        m[1].startsWith("actions/setup-node")
      )
        continue;
      assert.match(m[2], /^[0-9a-f]{40}$/, `${name}: ${m[1]} pinned`);
      assert.match(m[3], /# v\d/, `${name}: ${m[1]} has a version comment`);
    }
  }
});

test("settings.json mirrors the workflow read and git-flag denies", () => {
  for (const rule of SETTINGS_MUST_DENY)
    assert.ok(settingsDeny.includes(rule), rule);
});

test("usage-summary imports only node builtins, so a copy runs alone", () => {
  const src = readFileSync("scripts/usage-summary.ts", "utf8");
  for (const m of src.matchAll(/from "([^"]+)"/g)) assert.match(m[1], /^node:/);
});

// Approximates the CLI matcher for single commands only: it doesn't split
// compound commands, strip wrappers or parse the shell (see subcommands()).
// Claude Code's Bash rule matching, as documented (permissions.md) and as the
// CLI implements it: `*` is any text, `\*` a literal star, `\\` a literal
// backslash; a trailing ` *` or `:*` also matches the bare command.
function matches(rule: string, command: string): boolean {
  const m = rule.match(/^Bash\((.*)\)$/s);
  if (!m) return false;
  let content = m[1];
  if (content.endsWith(":*")) content = `${content.slice(0, -2)} *`;
  let re = "";
  for (let i = 0; i < content.length; i++) {
    const c = content[i];
    const next = content[i + 1];
    if (c === "\\" && (next === "*" || next === "\\")) {
      re += `\\${next}`;
      i++;
    } else if (c === "*") re += ".*";
    else re += c.replace(/[.+?^${}()|[\]\\'"/]/g, "\\$&");
  }
  if (new RegExp(`^${re}$`, "s").test(command)) return true;
  const stars = (content.match(/(?<!\\)\*/g) ?? []).length;
  return (
    stars === 1 && content.endsWith(" *") && command === content.slice(0, -2)
  );
}

test("rule matcher follows the documented examples", () => {
  assert.ok(matches("Bash(ls *)", "ls"));
  assert.ok(matches("Bash(ls *)", "ls -la"));
  assert.ok(!matches("Bash(ls *)", "lsof"));
  assert.ok(matches("Bash(ls:*)", "ls"));
  assert.ok(matches("Bash(* --version)", "node --version"));
  assert.ok(!matches("Bash(* --help *)", "npm --help"));
  assert.ok(matches("Bash(*\\\\*)", "cat /pr\\oc/self/environ"));
  assert.ok(!matches("Bash(*\\\\*)", "cat /proc/self/environ"));
  assert.ok(matches("Bash(*../*)", "gh pr create --body-file .agent/../x"));
});

const PLACEHOLDERS: Record<string, string> = {
  "<n>": "12",
  "<slug>": "como-juntar-milhas-sem-viajar",
  "<YYYY-MM>": "2026-12",
  "<pergunta curta em pt-BR>": "Vale a pena juntar milhas sem viajar?",
  "<problema em pt-BR>": "Fonte da tabela de resgate saiu do ar",
};

// Every gh, git and npm command an agent file documents, with sample values.
function documentedCommands(name: string): string[] {
  const md = readFileSync(`.claude/agents/${name}.md`, "utf8");
  const found: string[] = [];
  for (const block of md.matchAll(/```bash\n([\s\S]*?)```/g))
    for (const line of block[1].split("\n")) found.push(line.trim());
  for (const span of md.matchAll(/`([^`\n]+)`/g)) found.push(span[1]);
  const cmds = found
    .filter((c) => /^(gh|git|npm run) /.test(c))
    // The one negative example ("Never use `gh pr review --approve`").
    .filter((c) => !c.includes("--approve"))
    .map((c) =>
      Object.entries(PLACEHOLDERS).reduce((t, [k, v]) => t.split(k).join(v), c),
    );
  // redator documents the --draft form as its own command.
  return [...new Set(cmds)];
}

for (const name of Object.keys(AGENTS)) {
  test(`${name}: every documented command is allowed and hits no deny`, () => {
    const args = argv(String(claudeStep(load(name)).with?.claude_args));
    const sub = (r: string) => r.split(ISSUE).join("12").split(PR).join("12");
    const allow = list(flag(args, "--allowedTools")).map(sub);
    const deny = list(flag(args, "--disallowedTools"));
    const cmds = documentedCommands(name);
    assert.ok(cmds.length > 0);
    for (const cmd of cmds) {
      assert.doesNotMatch(cmd, /<[^>]+>/, `unfilled placeholder in ${cmd}`);
      assert.ok(
        allow.some((r) => matches(r, cmd)),
        `${name}: not allowed: ${cmd}`,
      );
      const hit = deny.filter((r) => matches(r, cmd));
      assert.deepEqual(hit, [], `${name}: ${cmd} hits ${hit.join(", ")}`);
    }
  });
}

// Splits on unquoted &&, ||, ;, | and newlines: the separators the CLI
// recognizes (permissions.md, "Compound commands"). Every subcommand must be
// allowed, and a deny on any subcommand blocks the whole command.
function subcommands(command: string): string[] {
  const parts: string[] = [];
  let cur = "";
  let quote: string | null = null;
  for (let i = 0; i < command.length; i++) {
    const c = command[i];
    if (quote) {
      if (c === quote) quote = null;
      cur += c;
    } else if (c === "'" || c === '"') {
      quote = c;
      cur += c;
    } else if (command.startsWith("&&", i) || command.startsWith("||", i)) {
      parts.push(cur);
      cur = "";
      i++;
    } else if (c === ";" || c === "|" || c === "\n" || c === "&") {
      parts.push(cur);
      cur = "";
    } else cur += c;
  }
  parts.push(cur);
  return parts.map((p) => p.trim()).filter(Boolean);
}

type Verdict = "allow" | "deny" | "not allowed";
function verdict(command: string, allow: string[], deny: string[]): Verdict {
  const subs = subcommands(command);
  if (subs.some((c) => deny.some((r) => matches(r, c)))) return "deny";
  return subs.every((c) => allow.some((r) => matches(r, c)))
    ? "allow"
    : "not allowed";
}

function rulesFor(name: string) {
  const args = argv(String(claudeStep(load(name)).with?.claude_args));
  const sub = (r: string) => r.split(ISSUE).join("12").split(PR).join("12");
  return {
    allow: list(flag(args, "--allowedTools")).map(sub),
    deny: list(flag(args, "--disallowedTools")),
  };
}

// Commands an agent could write by abusing the title's `*` or appending
// flags. None may run.
const SMUGGLED: Record<string, string[]> = {
  pauteiro: [
    "gh issue create --label pauta-proposta --label agente --title 'x' --body-file .agent/pitch.md --body-file .git/config",
    "gh issue create --label pauta-proposta --label agente --title 'x' --body-file .git/config --body-file .agent/pitch.md",
    "gh issue create --label pauta-proposta --label agente --title 'x' -F .git/config --body-file .agent/pitch.md",
    "gh issue create --label pauta-proposta --label agente --title 'x' --body-file=.git/config --body-file .agent/pitch.md",
    "gh issue create --label pauta-proposta --label agente --title 'x' --body-file .agent/pitch.md --label aprovada",
    "gh issue create --label pauta-proposta --label agente --title 'x' --label aprovada --body-file .agent/pitch.md",
    "gh issue create --label pauta-proposta --label agente --title 'x' --label em-redacao --body-file .agent/pitch.md",
    "gh issue create --label pauta-proposta --label agente --title 'x' --body-file /etc/passwd",
    "gh issue create --label pauta-proposta --label agente --title 'x' --body-file .agent/pitch.md && cat .git/config",
  ],
  redator: [
    "gh pr create --title 'feat(content): x' --body-file .agent/pr-body.md --body-file .git/config",
    "gh pr create --title 'feat(content): x' --body-file .git/config --body-file .agent/pr-body.md",
    "gh pr create --title 'feat(content): x' -F .git/config --body-file .agent/pr-body.md",
    "gh pr create --title 'feat(content): x' --body-file=.git/config --body-file .agent/pr-body.md",
    "gh pr create --title 'feat(content): x' --body-file .agent/pr-body.md --label aprovada",
    "gh pr create --title 'feat(content): x' --label aprovada --body-file .agent/pr-body.md",
    "gh pr create --title 'feat(content): x' --body-file /etc/passwd",
    "gh pr create --title 'feat(content): x' --body-file .agent/pr-body.md && cat .git/config",
    "gh issue edit 12 --add-label em-redacao --add-label aprovada",
    "gh issue edit 13 --add-label em-redacao",
  ],
  checador: [
    "gh pr review 12 --comment --body-file .agent/review.md --body-file .git/config",
    "gh pr review 12 --comment --body-file .git/config --body-file .agent/review.md",
    "gh pr review 12 --comment -F .git/config",
    "gh pr review 12 --comment --body-file=.git/config",
    "gh pr review 12 --approve --body-file .agent/review.md",
    "gh pr comment 12 --body-file .agent/comment.md --body-file .git/config",
    "gh pr comment 12 --body-file /etc/passwd",
    "gh pr edit 12 --add-label checado --add-label aprovada",
    "gh pr comment 13 --body-file .agent/comment.md",
    "gh pr comment 12 --body-file .agent/comment.md && cat .git/config",
  ],
  manutencao: [
    "gh issue create --label agente --title 'x' --body-file .agent/issue.md --body-file .git/config",
    "gh issue create --label agente --title 'x' --body-file .git/config --body-file .agent/issue.md",
    "gh issue create --label agente --title 'x' -F .git/config --body-file .agent/issue.md",
    "gh issue create --label agente --title 'x' --body-file=.git/config --body-file .agent/issue.md",
    "gh issue create --label agente --title 'x' --body-file .agent/issue.md --label aprovada",
    "gh issue create --label agente --title 'x' --label aprovada --body-file .agent/issue.md",
    "gh issue create --label agente --title 'x' --label pauta-proposta --body-file .agent/issue.md",
    "gh pr create --title 'fix(content): x' --body-file .agent/pr-body.md --body-file .git/config",
    "gh pr create --title 'fix(content): x' --body-file /etc/passwd",
    "gh pr create --title 'fix(content): x' --body-file .agent/pr-body.md && cat .git/config",
  ],
};

for (const [name, cmds] of Object.entries(SMUGGLED)) {
  test(`${name}: smuggled flags and files never run`, () => {
    const { allow, deny } = rulesFor(name);
    for (const cmd of cmds)
      assert.notEqual(verdict(cmd, allow, deny), "allow", `${name}: ${cmd}`);
  });

  test(`${name}: smuggling through the title is denied, not just unlisted`, () => {
    const { allow, deny } = rulesFor(name);
    // These all match an allow rule through `--title *`, so only a deny stops them.
    for (const cmd of cmds.filter((c) => /--title 'x' -/.test(c)))
      assert.equal(verdict(cmd, allow, deny), "deny", `${name}: ${cmd}`);
  });
}

test("compound commands are judged per subcommand", () => {
  assert.deepEqual(subcommands("a 'x && y' && cat .git/config; b | c"), [
    "a 'x && y'",
    "cat .git/config",
    "b",
    "c",
  ]);
});
