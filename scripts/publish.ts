// Publishes what an agent wrote once the agent has ended. The agents run
// with a read-only GitHub token and write JSON files, never commands; this
// script is the only thing that writes to GitHub.
//
// It runs in its own job on a fresh runner, from a trusted checkout of the
// base: the agent job hands over only an artifact (the .agent/*.json files
// and, for redator and manutencao, a git bundle of the agent's branch), which
// is untrusted data. Model text goes to the GitHub API inside JSON files and
// to git through argument arrays, never through a shell. Everything is
// validated before the first write, so a validation failure publishes nothing.
//
// usage: publish.ts <pauteiro|redator|checador|manutencao>
// env: GITHUB_REPOSITORY, GH_TOKEN (write-scoped), AGENT_DIR (the downloaded
// artifact), ISSUE (redator), PR (checador), BASE_BRANCH (redator,
// manutencao), GITHUB_SERVER_URL. The base commit is the checkout's HEAD.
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

// Model text could @mention anyone; a word joiner after @ keeps the text
// readable but stops the notification.
export const unmention = (text: string) => text.replaceAll("@", "@\u2060");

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

// Lowercase words joined by single hyphens, at most 60 characters: no
// leading, trailing or doubled hyphen.
const SLUG_PATTERN = "(?=[a-z0-9-]{1,60}$)[a-z0-9]+(?:-[a-z0-9]+)*";
const SLUG = new RegExp(`^${SLUG_PATTERN}$`);

export const pitchesSchema = z
  .array(z.object({ title: titleSchema, body: bodySchema(10_000) }))
  .max(5);
export const issueSchema = z.object({
  title: titleSchema,
  body: bodySchema(10_000),
});
// The cover prompt goes to an image model: one line, no URL, no handle.
export const coverPromptSchema = z
  .string()
  .min(10)
  .max(400)
  .refine((p) => !/http/i.test(p), "prompt has a URL")
  .refine((p) => !p.includes("@"), "prompt has @")
  .refine((p) => !/[\r\n]/.test(p), "prompt has a line break");
export const redatorPrSchema = z.object({
  slug: z.string().regex(SLUG),
  body: bodySchema(30_000),
  draft: z.boolean(),
  cover: z
    .object({
      prompt: coverPromptSchema,
      alt: z.string().min(10).max(160),
    })
    .strict()
    .optional(),
});
export const manutencaoPrSchema = z.object({
  body: bodySchema(30_000),
  draft: z.boolean(),
});
// APPROVE is not in the enum: a person is the only approver. The agent
// contract has no event; REQUEST_CHANGES is still read as "has problems".
export const reviewSchema = z.object({
  event: z.enum(["COMMENT", "REQUEST_CHANGES"]).optional(),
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

export const currentMonth = (now: Date) =>
  now.toISOString().slice(0, "YYYY-MM".length);

// redator: agent/<issue>-<slug>. manutencao: agent/manutencao-<this month,
// UTC>.
export function checkBranchName(
  agent: "redator" | "manutencao",
  branch: string,
  issue?: number,
  now = new Date(),
): void {
  const re =
    agent === "redator"
      ? new RegExp(`^agent/${issue}-${SLUG_PATTERN}$`)
      : new RegExp(`^agent/manutencao-${currentMonth(now)}$`);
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

// Brings the agent's branch in from the bundle the agent job uploaded. Every
// head in the bundle must pass checkBranchName before anything is fetched,
// and only the wanted branch is fetched. Hooks are off for the fetch.
export function importBranch(
  bundle: string,
  accept: (branch: string) => void,
  wanted: string | undefined,
  cwd?: string,
): string {
  if (!existsSync(bundle) || !lstatSync(bundle).isFile())
    throw new PublishError("no git bundle from the agent job");
  let heads: string[];
  try {
    git(["bundle", "verify", "--quiet", bundle], cwd);
    heads = git(["bundle", "list-heads", bundle], cwd)
      .split("\n")
      .filter(Boolean)
      .map((line) => line.split(" ")[1] ?? "");
  } catch {
    throw new PublishError("the git bundle is not valid on this base");
  }
  const branches = heads.map((ref) => {
    if (!ref.startsWith("refs/heads/"))
      throw new PublishError(`bundle ref not allowed: ${JSON.stringify(ref)}`);
    const branch = ref.slice("refs/heads/".length);
    accept(branch);
    return branch;
  });
  const branch = wanted ?? (branches.length === 1 ? branches[0] : undefined);
  if (!branch || !branches.includes(branch))
    throw new PublishError(
      `bundle has ${branches.length} branch(es), not the one expected`,
    );
  git(
    [
      "-c",
      "core.hooksPath=/dev/null",
      "fetch",
      "--quiet",
      "--no-tags",
      bundle,
      `+refs/heads/${branch}:refs/heads/${branch}`,
    ],
    cwd,
  );
  return branch;
}

export type Call = {
  method: "POST" | "DELETE";
  path: string;
  body?: Record<string, unknown>;
};

export function planPitches(
  pitches: z.infer<typeof pitchesSchema>,
  repo: string,
): Call[] {
  return pitches.map((p) => ({
    method: "POST",
    path: `repos/${repo}/issues`,
    body: {
      title: unmention(p.title),
      body: unmention(p.body),
      labels: [...LABELS.pitch],
    },
  }));
}

export function planIssue(
  issue: z.infer<typeof issueSchema>,
  repo: string,
): Call {
  return {
    method: "POST",
    path: `repos/${repo}/issues`,
    body: {
      title: unmention(issue.title),
      body: unmention(issue.body),
      labels: [...LABELS.issue],
    },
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
  return {
    method: "POST",
    path: `repos/${repo}/pulls`,
    body: { ...pr, body: unmention(pr.body) },
  };
}

// Always a COMMENT review: the bot opens every PR the checador reviews, and
// GitHub refuses REQUEST_CHANGES from a PR's own author. With problems the
// body says so and one PR comment follows per problem; checado only for a
// review without problems.
export function planReview(
  review: z.infer<typeof reviewSchema>,
  repo: string,
  pr: number,
): Call[] {
  const problems =
    review.comments.length > 0 || review.event === "REQUEST_CHANGES";
  const body = unmention(review.body);
  const calls: Call[] = [
    {
      method: "POST",
      path: `repos/${repo}/pulls/${pr}/reviews`,
      body: {
        event: "COMMENT",
        body: problems ? `**Mudanças pedidas**\n\n${body}` : body,
      },
    },
    ...review.comments.map((c): Call => ({
      method: "POST",
      path: `repos/${repo}/issues/${pr}/comments`,
      body: { body: unmention(c.body) },
    })),
  ];
  if (!problems)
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
  now?: Date;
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

  const bundle = join(dir, "agent.bundle");
  const base = () => git(["rev-parse", "HEAD"], deps.cwd);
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
    importBranch(
      bundle,
      (b) => checkBranchName("redator", b, n),
      branch,
      deps.cwd,
    );
    const sha = verifyCommits(base(), branch, deps.cwd);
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
      const branch = importBranch(
        bundle,
        (b) => checkBranchName("manutencao", b, undefined, deps.now),
        undefined,
        deps.cwd,
      );
      const sha = verifyCommits(base(), branch, deps.cwd);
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
    try {
      deps.api(pr);
    } catch (error) {
      // Best effort: don't leave a pushed branch without its PR.
      const branch = String(pr.body?.head);
      try {
        deps.api({
          method: "DELETE",
          path: `repos/${repo}/git/refs/heads/${branch}`,
        });
        done.push(`PR failed; deleted the pushed branch ${branch}`);
      } catch {
        done.push(`PR failed; could not delete the pushed branch ${branch}`);
      }
      throw new Error(
        `${done.join("\n")}\n${error instanceof Error ? error.message : String(error)}`,
        { cause: error },
      );
    }
    done.push(`opened PR: ${String(pr.body?.title)}`);
  }
  for (const c of calls) {
    deps.api(c);
    done.push(`${c.method} ${c.path}`);
  }
  if (done.length === 0) done.push("nothing to publish");
  return done;
}

// gh api with the JSON body in a file: no model text on any command line.
function ghApi(call: Call): void {
  const tmp = mkdtempSync(join(tmpdir(), "publish-"));
  try {
    const file = join(tmp, "body.json");
    const input = call.body ? ["--input", file] : [];
    if (call.body) writeFileSync(file, JSON.stringify(call.body));
    try {
      execFileSync(
        "gh",
        ["api", "--method", call.method, call.path, ...input, "--silent"],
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
