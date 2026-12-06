// The deployed origin and repository, kept in one place for canonical URLs,
// Open Graph tags and links to the GitHub process.
export const SITE_ORIGIN = "https://whaletalent.github.io";
export const REPO_URL = "https://github.com/whaletalent/letsgo";

// Absolute URL for a site path: origin + base path (e.g. `/letsgo`) + path.
export function siteUrl(path: string): string {
  const base = process.env.NEXT_PUBLIC_BASE_PATH ?? "";
  return `${SITE_ORIGIN}${base}${path}`;
}
