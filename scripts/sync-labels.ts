// Creates or updates the workflow labels on GitHub from .github/labels.yml.
// Uses the gh CLI, so run it with an account that can write to the repo:
//   GH_TOKEN=$(gh auth token --user <you>) npx tsx scripts/sync-labels.ts
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import YAML from "yaml";
import { z } from "zod";

const LabelSchema = z.object({
  name: z.string().min(1),
  color: z.string().regex(/^#?[0-9A-Fa-f]{6}$/),
  description: z.string().min(1),
});

const LabelsSchema = z.array(LabelSchema);

export type Label = z.infer<typeof LabelSchema>;

/** Arguments for `gh label create` for one label. No shell is involved. */
export function labelArgs(label: Label): string[] {
  return [
    "label",
    "create",
    label.name,
    "--color",
    label.color.replace(/^#/, ""),
    "--description",
    label.description,
    "--force",
  ];
}

function main(): void {
  const file = join(
    fileURLToPath(new URL(".", import.meta.url)),
    "..",
    ".github",
    "labels.yml",
  );
  const labels = LabelsSchema.parse(YAML.parse(readFileSync(file, "utf8")));
  for (const label of labels) {
    execFileSync("gh", labelArgs(label), { stdio: "inherit" });
  }
  console.log(`Synced ${labels.length} labels.`);
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  main();
}
