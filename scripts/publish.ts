// Publishes what an agent wrote to .agent/ once the agent has ended. The
// agents run with a read-only GitHub token and write JSON files, never
// commands; this script is the only thing that writes to GitHub.
//
// Trusted by construction: the workflow copies this file, guards/check-paths.ts
// and node_modules/zod to $RUNNER_TEMP before the agent starts and runs that
// copy with plain node, so nothing the agent touched runs here. Model text is
// data: it goes to the GitHub API inside JSON files and to git through
// argument arrays, never through a shell. Everything is validated before the
// first write, so a validation failure publishes nothing.
//
// usage: publish.ts <pauteiro|redator|checador|manutencao>
// env: GITHUB_REPOSITORY, GH_TOKEN (write-scoped), AGENT_DIR (default
// .agent), ISSUE (redator), PR (checador), BASE_SHA and BASE_BRANCH
// (redator, manutencao), GITHUB_SERVER_URL.
import { execFileSync } from "node:child_process";
import {
  appendFileSync,
  existsSync,
  lstatSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { z } from "zod";
import { badChanges, changedEntries } from "./guards/check-paths.ts";

export class PublishError extends Error {}

// Labels are fixed here; nothing the model writes can add one.
export const LABELS = {
  pitch: ["pauta-proposta", "agente"],
  issue: ["agente"],
  checked: "checado",
} as const;

// C0 and C1 control characters; bodies may keep tabs and line breaks.
function hasControl(text: string, keep = ""): boolean {
  for (const c of text) {
    const n = c.codePointAt(0) as number;
    if ((n < 0x20 || (n >= 0x7f && n <= 0x9f)) && !keep.includes(c))
      return true;
  }
  return false;
}

export const titleSchema = z
  .string()
  .min(10)
  .max(120)
  .refine((t) => !hasControl(t), "control characters in title")
  .refine((t) => !t.startsWith("-"), "title starts with -")
  .refine((t) => t.trim() === t, "title has surrounding whitespace");

const bodySchema = (max: number) =>
  z
    .string()
    .min(1)
    .max(max)
    .refine((b) => !hasControl(b, "\t\n\r"), "control characters in body");

const SLUG = /^[a-z0-9-]{1,60}$/;

export const pitchesSchema = z
  .array(z.object({ title: titleSchema, body: bodySchema(10_000) }))
  .max(5);
export const issueSchema = z.object({
  title: titleSchema,
  body: bodySchema(10_000),
});
export const redatorPrSchema = z.object({
  slug: z.string().regex(SLUG),
  body: bodySchema(30_000),
  draft: z.boolean(),
});
export const manutencaoPrSchema = z.object({
  body: bodySchema(30_000),
  draft: z.boolean(),
});
// APPROVE is not in the enum: a person is the only approver.
export const reviewSchema = z.object({
  event: z.enum(["COMMENT", "REQUEST_CHANGES"]),
  body: bodySchema(20_000),
  comments: z.array(z.object({ body: bodySchema(5_000) })).max(20),
});

export function parseOutput<T>(
  schema: z.ZodType<T>,
  raw: string,
  file: string,
): T {
  let json: unknown;
  try {
    json = JSON.parse(raw);
  } catch {
    throw new PublishError(`${file}: not valid JSON`);
  }
  const result = schema.safeParse(json);
  if (!result.success)
    throw new PublishError(`${file}: ${z.prettifyError(result.error)}`);
  return result.data;
}

// Reads one agent output file: a regular file (no symlink), at most 1 MB.
export function readOutput(dir: string, name: string): string | undefined {
  const path = join(dir, name);
  if (!existsSync(path)) return undefined;
  const st = lstatSync(path);
  if (!st.isFile()) throw new PublishError(`${name}: not a regular file`);
  if (st.size > 1_000_000) throw new PublishError(`${name}: larger than 1 MB`);
  return readFileSync(path, "utf8");
}

const CLOSING = /\b(?:close[sd]?|fix(?:e[sd])?|resolve[sd]?)\s*:?\s+#(\d+)/gi;

// A merged PR closes the issues its body names with a closing keyword, so
// the body may name only the redator's own issue.
export function checkClosingRefs(body: string, own?: number): void {
  for (const m of body.matchAll(CLOSING))
    if (Number(m[1]) !== own)
      throw new PublishError(`PR body closes #${m[1]}, which is not allowed`);
}

export function checkBranchName(
  agent: "redator" | "manutencao",
  branch: string,
  issue?: number,
): void {
  const re =
    agent === "redator"
      ? new RegExp(`^agent/${issue}-[a-z0-9-]{1,60}$`)
      : /^agent\/manutencao-\d{4}-(0[1-9]|1[0-2])$/;
  if (agent === "redator" && !Number.isInteger(issue))
    throw new PublishError("ISSUE missing");
  if (!re.test(branch))
    throw new PublishError(
      `branch name not allowed: ${JSON.stringify(branch)}`,
    );
}

const git = (args: string[], cwd?: string) =>
  execFileSync("git", args, {
    cwd,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
  }).trim();

// The branch must sit on top of the checked-out base, hold 1 to 20 commits and
// no merges, and change only content/ and data/ (no data/generated/, no
// symlinks or submodules). Returns the commit to push.
export function verifyCommits(
  base: string,
  branch: string,
  cwd?: string,
): string {
  if (!/^[0-9a-f]{40}([0-9a-f]{24})?$/.test(base))
    throw new PublishError(`base is not a commit id: ${JSON.stringify(base)}`);
  let sha: string;
  try {
    sha = git(["rev-parse", "--verify", `refs/heads/${branch}^{commit}`], cwd);
  } catch {
    throw new PublishError(`branch ${branch} does not exist`);
  }
  try {
    git(["merge-base", "--is-ancestor", base, sha], cwd);
  } catch {
    throw new PublishError(`${branch} is not on top of the base ${base}`);
  }
  const count = Number(git(["rev-list", "--count", `${base}..${sha}`], cwd));
  if (count < 1 || count > 20)
    throw new PublishError(`${branch} has ${count} commits (1 to 20 allowed)`);
  if (git(["rev-list", "--merges", `${base}..${sha}`], cwd))
    throw new PublishError(`${branch} contains a merge commit`);
  const entries = changedEntries(base, cwd, sha);
  if (entries.length === 0) throw new PublishError(`${branch} changes nothing`);
  const bad = badChanges(entries);
  if (bad.length > 0)
    throw new PublishError(
      `${branch} changes paths not allowed: ${bad.join(", ")}`,
    );
  return sha;
}

// The one local branch named like agent/manutencao-YYYY-MM.
export function findManutencaoBranch(cwd?: string): string {
  const names = git(
    ["for-each-ref", "--format=%(refname:short)", "refs/heads/agent/"],
    cwd,
  )
    .split("\n")
    .filter((b) => b.startsWith("agent/manutencao-"));
  if (names.length !== 1)
    throw new PublishError(
      `expected one agent/manutencao-* branch, found ${names.length}`,
    );
  checkBranchName("manutencao", names[0]);
  return names[0];
}

export type Call = {
  method: "POST";
  path: string;
  body: Record<string, unknown>;
  // Sent instead when GitHub refuses the call because the PR is the bot's own.
  ownPrFallback?: Call;
};

export function planPitches(
  pitches: z.infer<typeof pitchesSchema>,
  repo: string,
): Call[] {
  return pitches.map((p) => ({
    method: "POST",
    path: `repos/${repo}/issues`,
    body: { title: p.title, body: p.body, labels: [...LABELS.pitch] },
  }));
}

export function planIssue(
  issue: z.infer<typeof issueSchema>,
  repo: string,
): Call {
  return {
    method: "POST",
    path: `repos/${repo}/issues`,
    body: { title: issue.title, body: issue.body, labels: [...LABELS.issue] },
  };
}

export function planPr(
  repo: string,
  pr: {
    title: string;
    head: string;
    base: string;
    body: string;
    draft: boolean;
  },
): Call {
  return { method: "POST", path: `repos/${repo}/pulls`, body: { ...pr } };
}

// The review first, then one PR comment per problem; checado only for a
// clean COMMENT review with no problem comments.
export function planReview(
  review: z.infer<typeof reviewSchema>,
  repo: string,
  pr: number,
): Call[] {
  const reviews = `repos/${repo}/pulls/${pr}/reviews`;
  const calls: Call[] = [
    {
      method: "POST",
      path: reviews,
      body: { event: review.event, body: review.body },
      // GitHub refuses REQUEST_CHANGES on a PR its own author opened, and the
      // bot opens the agent PRs, so the request goes out as a comment review.
      ...(review.event === "REQUEST_CHANGES" && {
        ownPrFallback: {
          method: "POST",
          path: reviews,
          body: {
            event: "COMMENT",
            body: `**Mudanças pedidas**\n\n${review.body}`,
          },
        },
      }),
    },
    ...review.comments.map((c): Call => ({
      method: "POST",
      path: `repos/${repo}/issues/${pr}/comments`,
      body: { body: c.body },
    })),
  ];
  if (review.event === "COMMENT" && review.comments.length === 0)
    calls.push({
      method: "POST",
      path: `repos/${repo}/issues/${pr}/labels`,
      body: { labels: [LABELS.checked] },
    });
  return calls;
}

export type Deps = {
  api: (call: Call) => void;
  push: (sha: string, branch: string) => void;
  cwd?: string;
};

type Env = Record<string, string | undefined>;

const positive = (v: string | undefined, name: string) => {
  if (!v || !/^[1-9][0-9]*$/.test(v)) throw new PublishError(`${name} missing`);
  return Number(v);
};
const required = (v: string | undefined, name: string) => {
  if (!v) throw new PublishError(`${name} missing`);
  return v;
};

// Validates everything, then publishes. Returns summary lines.
export function publish(agent: string, env: Env, deps: Deps): string[] {
  const dir = env.AGENT_DIR || ".agent";
  const repo = required(env.GITHUB_REPOSITORY, "GITHUB_REPOSITORY");
  if (!/^[\w.-]+\/[\w.-]+$/.test(repo))
    throw new PublishError("GITHUB_REPOSITORY malformed");
  const need = <T>(schema: z.ZodType<T>, name: string): T => {
    const raw = readOutput(dir, name);
    if (raw === undefined) throw new PublishError(`${name} missing`);
    return parseOutput(schema, raw, name);
  };
  const optional = <T>(schema: z.ZodType<T>, name: string): T | undefined => {
    const raw = readOutput(dir, name);
    return raw === undefined ? undefined : parseOutput(schema, raw, name);
  };

  const calls: Call[] = [];
  let push: { sha: string; branch: string } | undefined;
  let pr: Call | undefined;

  if (agent === "pauteiro") {
    calls.push(...planPitches(need(pitchesSchema, "pitches.json"), repo));
  } else if (agent === "checador") {
    const n = positive(env.PR, "PR");
    calls.push(...planReview(need(reviewSchema, "review.json"), repo, n));
  } else if (agent === "redator") {
    const n = positive(env.ISSUE, "ISSUE");
    const out = need(redatorPrSchema, "pr.json");
    const branch = `agent/${n}-${out.slug}`;
    checkBranchName("redator", branch, n);
    checkClosingRefs(out.body, n);
    const sha = verifyCommits(
      required(env.BASE_SHA, "BASE_SHA"),
      branch,
      deps.cwd,
    );
    push = { sha, branch };
    const body = new RegExp(`\\bCloses #${n}\\b`).test(out.body)
      ? out.body
      : `Closes #${n}\n\n${out.body}`;
    pr = planPr(repo, {
      title: `feat(content): ${out.slug}`,
      head: branch,
      base: required(env.BASE_BRANCH, "BASE_BRANCH"),
      body,
      draft: out.draft,
    });
  } else if (agent === "manutencao") {
    const out = optional(manutencaoPrSchema, "pr.json");
    const issue = optional(issueSchema, "issue.json");
    if (out) {
      checkClosingRefs(out.body);
      const branch = findManutencaoBranch(deps.cwd);
      const sha = verifyCommits(
        required(env.BASE_SHA, "BASE_SHA"),
        branch,
        deps.cwd,
      );
      push = { sha, branch };
      pr = planPr(repo, {
        title: `fix(content): manutenção ${branch.slice("agent/manutencao-".length)}`,
        head: branch,
        base: required(env.BASE_BRANCH, "BASE_BRANCH"),
        body: out.body,
        draft: out.draft,
      });
    }
    if (issue) calls.push(planIssue(issue, repo));
  } else {
    throw new PublishError(`unknown agent: ${agent}`);
  }

  // Validation is over; from here on, publish.
  const done: string[] = [];
  if (push) {
    deps.push(push.sha, push.branch);
    done.push(`pushed ${push.branch} at ${push.sha}`);
  }
  if (pr) {
    deps.api(pr);
    done.push(`opened PR: ${String(pr.body.title)}`);
  }
  for (const c of calls) {
    try {
      deps.api(c);
      done.push(`${c.method} ${c.path}`);
    } catch (error) {
      if (!c.ownPrFallback || !/own pull request/i.test(String(error)))
        throw error;
      deps.api(c.ownPrFallback);
      done.push(`${c.method} ${c.path} (as a COMMENT review: own PR)`);
    }
  }
  if (done.length === 0) done.push("nothing to publish");
  return done;
}

// gh api with the JSON body in a file: no model text on any command line.
function ghApi(call: Call): void {
  const tmp = mkdtempSync(join(tmpdir(), "publish-"));
  try {
    const file = join(tmp, "body.json");
    writeFileSync(file, JSON.stringify(call.body));
    try {
      execFileSync(
        "gh",
        [
          "api",
          "--method",
          call.method,
          call.path,
          "--input",
          file,
          "--silent",
        ],
        { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] },
      );
    } catch (error) {
      const stderr = (error as { stderr?: string }).stderr ?? "";
      throw new Error(`${call.method} ${call.path}: ${stderr.trim()}`, {
        cause: error,
      });
    }
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
}

// Pushes one verified commit to one branch name with the write token, as an
// http header set through git's environment config for this process only.
// The session's credential helper is switched off and hooks are skipped.
function gitPush(env: Env, cwd?: string) {
  return (sha: string, branch: string) => {
    const server = env.GITHUB_SERVER_URL || "https://github.com";
    const token = required(env.GH_TOKEN, "GH_TOKEN");
    const basic = Buffer.from(`x-access-token:${token}`).toString("base64");
    const config: [string, string][] = [
      [`http.${server}/.extraheader`, `AUTHORIZATION: basic ${basic}`],
      ["credential.helper", ""],
      [`credential.${server}.helper`, ""],
      ["core.hooksPath", "/dev/null"],
    ];
    const gitEnv: Env = {
      ...process.env,
      GIT_TERMINAL_PROMPT: "0",
      GIT_CONFIG_COUNT: String(config.length),
    };
    config.forEach(([k, v], i) => {
      gitEnv[`GIT_CONFIG_KEY_${i}`] = k;
      gitEnv[`GIT_CONFIG_VALUE_${i}`] = v;
    });
    execFileSync(
      "git",
      [
        "push",
        `${server}/${env.GITHUB_REPOSITORY}.git`,
        `${sha}:refs/heads/${branch}`,
      ],
      {
        cwd,
        env: gitEnv as NodeJS.ProcessEnv,
        stdio: ["ignore", "inherit", "inherit"],
      },
    );
  };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const agent = process.argv[2];
  const summary = (text: string) => {
    if (process.env.GITHUB_STEP_SUMMARY)
      appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${text}\n`);
  };
  if (!agent) {
    console.error("usage: publish.ts <pauteiro|redator|checador|manutencao>");
    process.exit(2);
  }
  try {
    const done = publish(agent, process.env, {
      api: ghApi,
      push: gitPush(process.env),
    });
    summary(
      `### Published (${agent})\n\n${done.map((d) => `- ${d}`).join("\n")}`,
    );
    for (const d of done) console.log(d);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    const prefix =
      error instanceof PublishError ? "validation failed" : "publish failed";
    console.error(`publish ${agent}: ${prefix}: ${message}`);
    summary(
      `### Not published (${agent})\n\n${prefix}:\n\n\`\`\`\n${message}\n\`\`\``,
    );
    process.exit(1);
  }
}
