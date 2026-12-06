// Thin wrapper over the gh CLI. Always an args array through execFileSync,
// never a shell, so values like logins and refs cannot inject commands.
import { execFileSync } from "node:child_process";

export function gh(args: string[]): string {
  return execFileSync("gh", args, {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
  });
}

export function ghJson<T>(args: string[]): T {
  return JSON.parse(gh(args)) as T;
}

export function repoFrom(arg?: string): string {
  const repo = arg ?? process.env.GITHUB_REPOSITORY;
  if (!repo)
    throw new Error("repository missing: pass it or set GITHUB_REPOSITORY");
  return repo;
}

// Repository permission of a user: admin, maintain, write, triage, read or
// none. A login that cannot be resolved (404) has no permission.
export function permissionOf(repo: string, login: string): string {
  try {
    const out = gh([
      "api",
      `repos/${repo}/collaborators/${login}/permission`,
      "--jq",
      ".permission",
    ]);
    return out.trim();
  } catch {
    return "none";
  }
}
