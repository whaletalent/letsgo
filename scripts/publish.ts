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
// manutencao), GITHUB_SERVER_URL, COVER_FILE and BOT_ID (redator: where the
// cover job's image would be, set whenever that job ran, and the bot user id
// it is committed as). The base commit is the checkout's HEAD.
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
import { join, posix } from "node:path";
import { fileURLToPath } from "node:url";
import { z } from "zod";
import { badChanges, changedEntries } from "./guards/check-paths.ts";

export class PublishError extends Error {}

// Labels are fixed here; nothing the model writes can add one.
export const LABELS = {
  pitch: ["pauta-proposta", "agente"],
  issue: ["agente"],
  checked: "checado",
  approved: "aprovada",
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
  draft: z.boolean().default(false),
  cover: z
    .object({
      prompt: coverPromptSchema,
      alt: z.string().min(10).max(160),
    })
    .strict()
    .optional(),
});
// The redator's way to give up on a pitch it can't source: no branch, no
// pr.json, only the reason, which the publish job posts on the issue.
export const redatorSkipSchema = z
  .object({ reason: bodySchema(4_000) })
  .strict();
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

const git = (args: string[], cwd?: string, env?: NodeJS.ProcessEnv) =>
  execFileSync("git", args, {
    cwd,
    env,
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

// A cover problem: publish goes on without the cover and says why.
export class CoverError extends Error {}

// Appended to the PR body (pt-BR, like the body's headings) when the cover
// job ran but no cover was added: CI stays red on the cover test until one
// is.
export const COVER_NOTE =
  "## Capa\n\nEste PR saiu sem capa (o motivo está no resumo do job publish). O teste de capa do CI fica vermelho até a capa ser adicionada: veja docs/runbook.md, 2.2.1.";

const COVER_DIR = "public/ilustracoes/posts";
const COVER_MAX_IN = 2 * 1024 * 1024;
const COVER_MAX_OUT = 400 * 1024;
const ENCODER = fileURLToPath(
  new URL("./images/encode-cover.ts", import.meta.url),
);

// Whether the commits base..head add the post content/guias/<slug>.mdx or
// content/noticias/<slug>.mdx (the same range verifyCommits checks).
export function addsPost(
  base: string,
  head: string,
  slug: string,
  cwd?: string,
): boolean {
  const posts = ["guias", "noticias"].map((d) => `content/${d}/${slug}.mdx`);
  return changedEntries(base, cwd, head).some(
    (e) => e.status === "A" && posts.includes(e.path),
  );
}

// The image service's bytes are untrusted: a JPEG (FF D8 FF), at most 2 MB.
export function checkCover(bytes: Buffer, max = COVER_MAX_IN): void {
  if (bytes[0] !== 0xff || bytes[1] !== 0xd8 || bytes[2] !== 0xff)
    throw new CoverError("not a JPEG");
  if (bytes.length > max)
    throw new CoverError(
      max >= 1024 * 1024
        ? `larger than ${max / 1024 / 1024} MB`
        : `larger than ${max / 1024} KB`,
    );
}

// Adds the cover to an agent branch that verifyCommits already passed, as
// one commit of the publisher's own on top of it: the image is checked,
// re-encoded by scripts/images/encode-cover.ts (a child process with no
// token in its environment and a timeout), and committed with plumbing on a
// temporary index, so the publish checkout, its index and the agent's
// commits stay as they are, and no hook or attribute filter runs. Returns the new head, or
// undefined when there is no file. Throws CoverError on any refusal,
// including a re-encoded image over maxBytes (400 KB by default).
export function addCover(
  branch: string,
  slug: string,
  file: string,
  botId: string | undefined,
  cwd?: string,
  maxBytes = COVER_MAX_OUT,
): string | undefined {
  if (!existsSync(file)) return undefined;
  if (!SLUG.test(slug)) throw new CoverError("bad slug");
  const path = posix.join(COVER_DIR, `${slug}.jpg`);
  if (posix.dirname(path) !== COVER_DIR) throw new CoverError("bad path");
  if (!botId || !/^[1-9][0-9]*$/.test(botId))
    throw new CoverError("BOT_ID missing");
  const st = lstatSync(file);
  if (!st.isFile()) throw new CoverError("not a regular file");
  if (st.size > COVER_MAX_IN) throw new CoverError("larger than 2 MB");
  checkCover(readFileSync(file));

  const head = git(
    ["rev-parse", "--verify", `refs/heads/${branch}^{commit}`],
    cwd,
  );
  let exists = true;
  try {
    git(["cat-file", "-e", `${head}:${path}`], cwd);
  } catch {
    exists = false;
  }
  if (exists) throw new CoverError(`${branch} already has ${path}`);

  const tmp = mkdtempSync(join(tmpdir(), "cover-"));
  try {
    const out = join(tmp, "cover.jpg");
    try {
      execFileSync(process.execPath, [ENCODER, file, out], {
        // No token, nothing from the job: only what the decoder needs.
        env: { NODE_ENV: "production" },
        stdio: ["ignore", "ignore", "pipe"],
        timeout: 60_000,
      });
    } catch {
      throw new CoverError("could not re-encode the image");
    }
    const encoded = readFileSync(out);
    checkCover(encoded, maxBytes);

    const name = "letsgo-blog-bot[bot]";
    const email = `${botId}+letsgo-blog-bot[bot]@users.noreply.github.com`;
    const env: NodeJS.ProcessEnv = {
      ...process.env,
      GIT_INDEX_FILE: join(tmp, "index"),
      GIT_AUTHOR_NAME: name,
      GIT_AUTHOR_EMAIL: email,
      GIT_COMMITTER_NAME: name,
      GIT_COMMITTER_EMAIL: email,
    };
    const blob = git(["hash-object", "-w", "--no-filters", out], cwd);
    git(["read-tree", head], cwd, env);
    git(
      ["update-index", "--add", "--cacheinfo", `100644,${blob},${path}`],
      cwd,
      env,
    );
    const tree = git(["write-tree"], cwd, env);
    const sha = git(
      [
        "commit-tree",
        "--no-gpg-sign",
        tree,
        "-p",
        head,
        "-m",
        `chore(content): add the cover for ${slug}`,
      ],
      cwd,
      env,
    );
    // The new commit adds exactly the cover, as a regular file.
    const entries = changedEntries(head, cwd, sha);
    if (
      entries.length !== 1 ||
      entries[0]?.path !== path ||
      entries[0]?.mode !== "100644"
    )
      throw new CoverError("the cover commit changes more than the cover");
    git(["update-ref", `refs/heads/${branch}`, sha, head], cwd);
    return sha;
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
}

export type Call = {
  method: "POST" | "DELETE";
  path: string;
  body?: Record<string, unknown>;
};

// Case, accents, punctuation and spacing don't make a title new.
export function sameTitleKey(title: string): string {
  return title
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

// Drops pitches whose title matches an existing pitch issue or an earlier
// pitch of the same run. Returns the kept pitches and the dropped titles.
export function dedupePitches<T extends { title: string }>(
  pitches: T[],
  existing: string[],
): { kept: T[]; dropped: string[] } {
  const seen = new Set(existing.map(sameTitleKey));
  const kept: T[] = [];
  const dropped: string[] = [];
  for (const p of pitches) {
    const key = sameTitleKey(p.title);
    if (seen.has(key)) dropped.push(p.title);
    else {
      seen.add(key);
      kept.push(p);
    }
  }
  return { kept, dropped };
}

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

// A pitch the redator gave up on: say why on the issue and take it out of
// the queue (no aprovada), so the next run does not pick it again. The
// rollback job removes em-redacao, since no PR opened.
export const SKIP_NOTE =
  "A pauta saiu da fila: o rótulo `aprovada` foi removido. Para tentar de novo, ponha o rótulo outra vez.";

export function planSkip(
  skip: z.infer<typeof redatorSkipSchema>,
  repo: string,
  issue: number,
): Call[] {
  return [
    {
      method: "POST",
      path: `repos/${repo}/issues/${issue}/comments`,
      body: {
        body: `**O redator não escreveu esta pauta.**\n\n${unmention(skip.reason)}\n\n${SKIP_NOTE}`,
      },
    },
    {
      method: "DELETE",
      path: `repos/${repo}/issues/${issue}/labels/${LABELS.approved}`,
    },
  ];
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
  // Titles of every pitch issue already opened (open or closed). Without it,
  // no pitch is checked against existing ones (tests only: the CLI passes it).
  pitchTitles?: () => string[];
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
  const notes: string[] = [];
  let push: { sha: string; branch: string } | undefined;
  let pr: Call | undefined;

  if (agent === "pauteiro") {
    const { kept, dropped } = dedupePitches(
      need(pitchesSchema, "pitches.json"),
      deps.pitchTitles?.() ?? [],
    );
    for (const t of dropped)
      notes.push(`skipped a pitch already proposed: ${JSON.stringify(t)}`);
    calls.push(...planPitches(kept, repo));
  } else if (agent === "checador") {
    const n = positive(env.PR, "PR");
    calls.push(...planReview(need(reviewSchema, "review.json"), repo, n));
  } else if (agent === "redator" && readOutput(dir, "pr.json") === undefined) {
    // No article: the agent must say why (skip.json), and left no branch.
    const n = positive(env.ISSUE, "ISSUE");
    const skip = optional(redatorSkipSchema, "skip.json");
    if (!skip) throw new PublishError("pr.json missing (and no skip.json)");
    calls.push(...planSkip(skip, repo, n));
    notes.push(`skipped issue #${n}: commented the reason, removed aprovada`);
    // Nothing is pushed on a skip, so a branch the agent began is dropped.
    if (existsSync(bundle)) notes.push("ignored the agent's branch");
  } else if (agent === "redator") {
    const n = positive(env.ISSUE, "ISSUE");
    if (readOutput(dir, "skip.json") !== undefined)
      throw new PublishError("both pr.json and skip.json: refusing both");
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
    // After the agent's commits passed: the cover is the publisher's own
    // commit, outside content/ and data/, so it is never run through
    // verifyCommits. A cover problem never stops the post; it is named in the
    // summary and in the PR body. COVER_FILE is set whenever the cover job
    // ran, so a missing file means it made no image.
    let coverMissing = false;
    if (env.COVER_FILE)
      try {
        // The cover is named by the slug: the agent's commits must add the
        // post with that name.
        if (!addsPost(base(), sha, out.slug, deps.cwd))
          throw new CoverError(
            `no post file content/(guias|noticias)/${out.slug}.mdx in the branch`,
          );
        const head = addCover(
          branch,
          out.slug,
          env.COVER_FILE,
          env.BOT_ID,
          deps.cwd,
        );
        if (!head)
          throw new CoverError("the cover job made no image (see its log)");
        push = { sha: head, branch };
        notes.push(`added the cover ${COVER_DIR}/${out.slug}.jpg`);
      } catch (error) {
        const reason =
          error instanceof CoverError
            ? error.message
            : "unexpected error adding it";
        notes.push(`warning: no cover: ${reason}`);
        coverMissing = true;
        if (!(error instanceof CoverError)) console.error(error);
      }
    const closes = new RegExp(`\\bCloses #${n}\\b`).test(out.body)
      ? out.body
      : `Closes #${n}\n\n${out.body}`;
    const body = coverMissing ? `${closes}\n\n${COVER_NOTE}` : closes;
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
  done.push(...notes);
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

// Every pitch issue, open or closed, so a rejected pitch is not reopened. A
// failure throws: the run publishes nothing rather than risk duplicates.
function listPitchTitles(repo: string): string[] {
  const out = execFileSync(
    "gh",
    [
      "issue",
      "list",
      "--repo",
      repo,
      "--label",
      LABELS.pitch[0],
      "--state",
      "all",
      "--limit",
      "500",
      "--json",
      "title",
    ],
    { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] },
  );
  return (JSON.parse(out) as { title: string }[]).map((i) => i.title);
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
      pitchTitles: () => listPitchTitles(process.env.GITHUB_REPOSITORY ?? ""),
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
