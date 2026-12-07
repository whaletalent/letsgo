import assert from "node:assert/strict";
import { test } from "node:test";
import {
  buildCoverPrompt,
  COVER_MODEL,
  GENERATOR,
  HOUSE_STYLE,
  runCover,
  type CoverDeps,
} from "../scripts/images/cover";

const PR = "/run/agent-output/pr.json";
const OUT = "/run/cover/cover.jpg";
const PROMPT = "A quiet beach in Bahia at dawn, fishing boats on the sand";
const pr = (extra: Record<string, unknown> = {}) =>
  JSON.stringify({
    slug: "praia-bahia",
    body: "Corpo.",
    draft: false,
    ...extra,
  });
const withCover = (prompt = PROMPT) =>
  pr({ cover: { prompt, alt: "Praia na Bahia ao amanhecer" } });

type Fake = CoverDeps & {
  calls: { file: string; args: string[] }[];
  logs: string[];
  files: Map<string, string>;
};
function fake(
  files: Record<string, string>,
  exec?: (file: string, args: string[], f: Fake) => void,
): Fake {
  const f: Fake = {
    calls: [],
    logs: [],
    files: new Map(Object.entries(files)),
    readFile: (p) => {
      const v = f.files.get(p);
      if (v === undefined) throw new Error(`ENOENT ${p}`);
      return v;
    },
    exists: (p) => f.files.has(p),
    remove: (p) => void f.files.delete(p),
    exec: (file, args) => {
      f.calls.push({ file, args });
      exec?.(file, args, f);
    },
    log: (m) => void f.logs.push(m),
  };
  return f;
}
// A generator that writes the image, as generate.py does.
const writes = (_: string, args: string[], f: Fake) =>
  void f.files.set(args[args.indexOf("-o") + 1], "jpeg");

test("buildCoverPrompt keeps the prompt and appends the house style", () => {
  assert.equal(
    HOUSE_STYLE,
    "Editorial travel photograph, soft natural light, warm paper tones, shallow depth of field. No text, no letters, no logos, no people's faces.",
  );
  const full = buildCoverPrompt(PROMPT);
  assert.equal(full, `${PROMPT}. ${HOUSE_STYLE}`);
  assert.equal(buildCoverPrompt(`${PROMPT}.`), `${PROMPT}. ${HOUSE_STYLE}`);
  assert.equal(full.split(HOUSE_STYLE).length - 1, 1);
});

test("buildCoverPrompt adds the suffix only once", () => {
  const once = buildCoverPrompt(PROMPT);
  assert.equal(buildCoverPrompt(once), once);
  assert.equal(buildCoverPrompt(`${PROMPT}.`).split(HOUSE_STYLE).length, 2);
});

test("no pr.json: no generation, exit 0", () => {
  const f = fake({});
  assert.equal(runCover(PR, OUT, f), 0);
  assert.equal(f.calls.length, 0);
  assert.ok(!f.files.has(OUT));
  assert.match(f.logs.join("\n"), /no pr\.json/i);
});

test("no cover in pr.json: no generation, exit 0", () => {
  const f = fake({ [PR]: pr() });
  assert.equal(runCover(PR, OUT, f), 0);
  assert.equal(f.calls.length, 0);
  assert.match(f.logs.join("\n"), /no cover/i);
});

test("invalid pr.json or an unsafe prompt: no generation, exit 0", () => {
  for (const body of [
    "not json",
    pr({ slug: "Bad Slug" }),
    withCover("See https://example.com for the beach view"),
    withCover("A beach photo for @someone at dawn"),
    withCover("A beach\nat dawn with fishing boats"),
    pr({ cover: { prompt: PROMPT, alt: "Praia na Bahia", extra: 1 } }),
    // generate.py's argparse would read these as options.
    withCover("--model=nano-banana-pro a beach at dawn"),
    withCover("  -o /tmp/elsewhere.jpg beach"),
  ]) {
    const f = fake({ [PR]: body });
    assert.equal(runCover(PR, OUT, f), 0, body);
    assert.equal(f.calls.length, 0, body);
    assert.ok(!f.files.has(OUT), body);
  }
});

test("a valid cover runs the free generator once, without a shell", () => {
  const f = fake({ [PR]: withCover() }, writes);
  assert.equal(runCover(PR, OUT, f), 0);
  assert.equal(f.calls.length, 1);
  assert.equal(f.calls[0].file, "python3");
  assert.deepEqual(f.calls[0].args, [
    GENERATOR,
    buildCoverPrompt(PROMPT),
    "-o",
    OUT,
    "-m",
    "flux-1-schnell",
  ]);
  assert.equal(COVER_MODEL, "flux-1-schnell");
  assert.match(GENERATOR, /scripts\/images\/generate\.py$/);
  assert.ok(f.files.has(OUT));
});

test("a failing generator: warning, exit 0, no file left", () => {
  const f = fake({ [PR]: withCover() }, (file, args, ff) => {
    writes(file, args, ff); // even a file written before the failure goes
    throw new Error("Command failed: python3 … exit 1");
  });
  assert.equal(runCover(PR, OUT, f), 0);
  assert.equal(f.calls.length, 1);
  assert.ok(!f.files.has(OUT));
  assert.match(f.logs.join("\n"), /::warning::/);
  // The prompt is agent text: it never reaches the log.
  assert.doesNotMatch(f.logs.join("\n"), /Bahia/);
});

test("a generator that writes nothing: warning, exit 0", () => {
  const f = fake({ [PR]: withCover() });
  assert.equal(runCover(PR, OUT, f), 0);
  assert.equal(f.calls.length, 1);
  assert.ok(!f.files.has(OUT));
  assert.match(f.logs.join("\n"), /::warning::/);
});
