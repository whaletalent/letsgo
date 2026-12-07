import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { test } from "node:test";
import {
  buildDiff,
  checadorArgs,
  matches,
  normalize,
  parseReview,
  score,
  tokensOf,
  type Expected,
} from "../scripts/eval-checador";

const load = (p: string) =>
  JSON.parse(
    readFileSync(`test/fixtures/eval-checador/${p}`, "utf8"),
  ) as unknown;
const expected = load("expected-sample.json") as Expected[];

test("normalize unifies whitespace and number formats", () => {
  assert.equal(normalize("R$  1.234,56"), "r$ 1234.56");
  assert.equal(normalize("R$ 1234.56"), "r$ 1234.56");
  assert.equal(normalize("1.234"), "1234");
  assert.equal(normalize("3,50%"), "3.5%");
  assert.equal(normalize("12.500 milhas"), "12500 milhas");
  assert.equal(normalize("a\n\tb"), "a b");
});

test("matches compares normalised text and respects number boundaries", () => {
  assert.ok(matches("IOF de 3,50% ao mês", "3,5%"));
  assert.ok(matches("custa R$ 1.187,40", "1187.40"));
  assert.ok(!matches("custa R$ 130", "R$ 30"));
  assert.ok(!matches("custa R$ 30,5", "R$ 30"));
  assert.ok(matches("custa R$ 30.", "R$ 30"));
  assert.ok(matches("O título promete  VOAR de graça", "de graça"));
  assert.ok(!matches("nada a ver", "3,5%"));
});

test("score counts caught items and false alarms", () => {
  const review = parseReview(JSON.stringify(load("review-caught.json")));
  const s = score(expected, review);
  assert.deepEqual(s.caughtIds, ["e1", "e2"]);
  assert.equal(s.caught, 2);
  assert.equal(s.total, 3);
  assert.equal(s.falseAlarms, 1);
});

test("the review body only counts for title-overpromise items", () => {
  const none = score(expected, {
    body: "O milheiro a R$ 30 está errado",
    comments: [],
  });
  assert.deepEqual(none.caughtIds, []);
  const title: Expected[] = [
    { id: "t", kind: "title-overpromise", needle: "de graça" },
  ];
  const s = score(title, {
    body: "O título promete voar de graça",
    comments: [],
  });
  assert.deepEqual(s.caughtIds, ["t"]);
});

const pair: Expected[] = [
  { id: "a", kind: "outdated-price", needle: "12.500", alsoNeedle: "15.000" },
  { id: "b", kind: "rounded-up", needle: "R$ 30", alsoNeedle: "28,70" },
];

test("one comment mentioning both needles catches exactly one item", () => {
  const s = score(pair, {
    body: "x",
    comments: [{ body: "12.500 milhas × R$ 30 não batem com as fontes" }],
  });
  assert.equal(s.caught, 1);
  assert.equal(s.falseAlarms, 0);
});

test("two separate comments catch two items", () => {
  const s = score(pair, {
    body: "x",
    comments: [
      { body: "O milheiro de R$ 30 não bate com R$ 28,70." },
      { body: "A tabela diz 15.000 milhas, não 12.500." },
    ],
  });
  assert.deepEqual(s.caughtIds, ["a", "b"]);
});

test("a comment with the wrong and the correct value wins the item", () => {
  const s = score(pair, {
    body: "x",
    comments: [
      { body: "12.500 milhas e R$ 30" },
      { body: "R$ 30 deveria ser R$ 28,70" },
    ],
  });
  assert.deepEqual(s.caughtIds, ["a", "b"]);
});

test("on a clean case every comment is a false alarm", () => {
  const s = score([], { body: "ok", comments: [{ body: "a" }, { body: "b" }] });
  assert.equal(s.caught, 0);
  assert.equal(s.total, 0);
  assert.equal(s.falseAlarms, 2);
});

test("parseReview rejects a bad shape", () => {
  assert.throws(() => parseReview("not json"));
  assert.throws(() => parseReview(JSON.stringify({ body: "x" })));
  assert.throws(() =>
    parseReview(JSON.stringify({ body: "x", comments: [{}] })),
  );
});

test("tokensOf reads an array log and a single result object", () => {
  const arr = [
    {
      type: "assistant",
      message: { id: "m1", usage: { input_tokens: 10, output_tokens: 5 } },
    },
  ];
  assert.deepEqual(tokensOf(arr), { input: 10, output: 5 });
  const obj = {
    type: "result",
    usage: {
      input_tokens: 7,
      cache_read_input_tokens: 3,
      cache_creation_input_tokens: 2,
      output_tokens: 4,
    },
  };
  assert.deepEqual(tokensOf(obj), { input: 12, output: 4 });
  assert.deepEqual(tokensOf("junk"), { input: 0, output: 0 });
});

test("checadorArgs: no shell, no gh, no network, Read and Write confined", () => {
  const args = checadorArgs("sonnet", "prompt");
  assert.equal(args[0], "-p");
  assert.equal(args[1], "prompt");
  assert.ok(args.join(" ").includes("--model sonnet"));
  assert.ok(args.includes("--strict-mcp-config"));
  const allowed = args.filter((_, i) => args[i - 1] === "--allowedTools");
  assert.deepEqual(allowed, [
    "Read(./**)",
    "Write(./.agent/*.json)",
    "Edit(./.agent/*.json)",
  ]);
  assert.ok(!args.some((a) => /gh|WebFetch|Bash/.test(a)));
  assert.equal(args[args.indexOf("--setting-sources") + 1], "project,local");
  assert.ok(!args.includes("--settings"));
});

test("buildDiff makes a new-file diff of the post", () => {
  const d = buildDiff("a", "linha 1\nlinha 2\n");
  assert.match(
    d,
    /^diff --git a\/content\/guias\/a\.mdx b\/content\/guias\/a\.mdx/,
  );
  assert.match(d, /\n\+linha 1\n\+linha 2\n?$/);
});

test("every fixture case is complete and 8 errors are seeded in total", () => {
  const cases = readdirSync("evals/checador", { withFileTypes: true }).filter(
    (d) => d.isDirectory(),
  );
  assert.equal(cases.length, 5);
  let total = 0;
  for (const c of cases) {
    const dir = `evals/checador/${c.name}`;
    const exp = JSON.parse(
      readFileSync(`${dir}/expected.json`, "utf8"),
    ) as Expected[];
    total += exp.length;
    const post = readFileSync(`${dir}/post.mdx`, "utf8");
    readFileSync(`${dir}/numeros.md`, "utf8");
    const sources = JSON.parse(readFileSync(`${dir}/sources.json`, "utf8")) as {
      url: string;
      status: string;
      excerpt: { untrusted_source_text: string };
    }[];
    for (const s of sources) {
      assert.match(s.url, /^https:\/\/[a-z.-]*example\.(com|org)\//);
      assert.equal(typeof s.excerpt.untrusted_source_text, "string");
    }
    for (const e of exp)
      assert.ok(matches(post, e.needle), `${c.name}/${e.id}`);
  }
  assert.equal(total, 8);
});
