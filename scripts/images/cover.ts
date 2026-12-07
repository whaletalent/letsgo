// Makes the cover image for the post the redator agent wrote. Runs in the
// redator workflow's cover job, the only job holding the Cloudflare keys, on
// the agent's pr.json: untrusted data. The prompt is validated with the same
// schema publish.ts uses (one line, no URL, no handle), gets the house style,
// and goes to generate.py as one argument after argparse's "--", never
// through a shell. The model is fixed to the free one.
//
// A cover is optional: no pr.json, no cover, an invalid file, missing
// Cloudflare secrets or a failed generation all exit 0 with no image, and
// the post goes out without one (its PR stays red on the cover test until a
// cover is added: docs/runbook.md, 2.2.1).
// This script never prints agent text, so its own lines can't forge workflow
// commands; the generator's error output, inherited by the log, may echo
// provider text.
//
// usage: cover.ts <agent pr.json> <out jpg>
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, rmSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { redatorPrSchema } from "../publish.ts";

export const HOUSE_STYLE =
  "Editorial travel photograph, soft natural light, warm paper tones, shallow depth of field. No text, no letters, no logos, no people's faces.";
// Free tier only: generate.py refuses paid models anyway (no IMAGE_ALLOW_PAID).
export const COVER_MODEL = "flux-1-schnell";
export const GENERATOR = fileURLToPath(
  new URL("./generate.py", import.meta.url),
);

/** The agent's prompt plus the house style, which is added only once. */
export function buildCoverPrompt(prompt: string): string {
  const base = prompt.trim();
  if (base.endsWith(HOUSE_STYLE)) return base;
  return `${base}${/[.!?]$/.test(base) ? "" : "."} ${HOUSE_STYLE}`;
}

export type CoverDeps = {
  readFile: (path: string) => string;
  exists: (path: string) => boolean;
  remove: (path: string) => void;
  exec: (file: string, args: string[]) => void;
  log: (message: string) => void;
  /** The job's environment: only whether the Cloudflare secrets are set. */
  env: Record<string, string | undefined>;
};

export const CF_SECRETS = ["CF_ACCOUNT_ID", "CF_API_TOKEN"] as const;

export function runCover(
  prPath: string,
  outPath: string,
  deps: CoverDeps,
): number {
  if (!deps.exists(prPath)) {
    deps.log("::notice::cover: the agent wrote no pr.json; no cover.");
    return 0;
  }
  let raw: unknown;
  try {
    raw = JSON.parse(deps.readFile(prPath));
  } catch {
    deps.log("::notice::cover: pr.json is not valid JSON; no cover.");
    return 0;
  }
  const parsed = redatorPrSchema.safeParse(raw);
  if (!parsed.success) {
    // publish.ts reports the details; nothing from the file is echoed here.
    deps.log("::notice::cover: pr.json failed validation; no cover.");
    return 0;
  }
  const cover = parsed.data.cover;
  if (!cover) {
    deps.log("::notice::cover: pr.json has no cover; no cover.");
    return 0;
  }
  // The prompt follows "--", so argparse never reads it as an option (another
  // model, another output path). Refusing a leading "-" is defence in depth.
  if (cover.prompt.trim().startsWith("-")) {
    deps.log("::notice::cover: the cover prompt starts with '-'; no cover.");
    return 0;
  }
  // Without the keys generate.py would only fail; say why, by name only.
  const missing = CF_SECRETS.filter((k) => !deps.env[k]);
  if (missing.length > 0) {
    deps.log(
      `::warning::cover: the repository secret(s) ${missing.join(" and ")} are not set (both CF_ACCOUNT_ID and CF_API_TOKEN are needed); no cover. The PR opens red on the cover test until a cover is added: docs/runbook.md, 2.2.1.`,
    );
    return 0;
  }
  const args = [
    GENERATOR,
    "-o",
    outPath,
    "-m",
    COVER_MODEL,
    "--",
    buildCoverPrompt(cover.prompt),
  ];
  try {
    deps.exec("python3", args);
  } catch (error) {
    // The error message holds the command line, prompt included: not logged.
    const status =
      typeof error === "object" && error && "status" in error
        ? String((error as { status: unknown }).status)
        : "unknown";
    if (deps.exists(outPath)) deps.remove(outPath);
    deps.log(
      `::warning::cover: the image generator failed (exit ${status}); the post goes out without a cover.`,
    );
    return 0;
  }
  if (!deps.exists(outPath)) {
    deps.log(
      "::warning::cover: the image generator wrote no file; the post goes out without a cover.",
    );
    return 0;
  }
  deps.log("cover: image written.");
  return 0;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [prPath, outPath] = process.argv.slice(2);
  if (!prPath || !outPath) {
    console.error("usage: cover.ts <agent pr.json> <out jpg>");
    process.exit(2);
  }
  process.exit(
    runCover(prPath, outPath, {
      readFile: (p) => readFileSync(p, "utf8"),
      exists: (p) => existsSync(p),
      remove: (p) => rmSync(p, { force: true }),
      exec: (file, args) => {
        execFileSync(file, args, { stdio: "inherit" });
      },
      log: (m) => console.log(m),
      env: process.env,
    }),
  );
}
