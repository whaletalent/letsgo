// Server-only: reads the filesystem at build time (static export), so keep it
// out of "use client" files. illustrations.ts holds the client-safe parts.
import { existsSync } from "node:fs";
import { join } from "node:path";
import { handPostCover, type Illustration } from "./illustrations";

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

// A hand-mapped cover wins; otherwise the redator's generated file, if any.
export function postCover(
  slug: string,
  coverAlt?: string,
  root: string = process.cwd(),
): Illustration | undefined {
  const hand = handPostCover(slug);
  if (hand) return hand;
  if (!SLUG.test(slug)) return undefined;
  const src = `/ilustracoes/posts/${slug}.jpg`;
  if (!existsSync(join(root, "public", src))) return undefined;
  return { src, alt: coverAlt ?? "" };
}
