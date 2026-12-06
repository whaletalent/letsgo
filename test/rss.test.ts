import assert from "node:assert/strict";
import { afterEach, beforeEach, test } from "node:test";
import { XMLParser } from "fast-xml-parser";
import { getCities } from "../src/lib/data";
import { filterByCity } from "../src/lib/content";
import { CITIES, buildFeed, cityFeed } from "../src/lib/rss";

const originalBasePath = process.env.NEXT_PUBLIC_BASE_PATH;

beforeEach(() => {
  process.env.NEXT_PUBLIC_BASE_PATH = "/letsgo";
});

afterEach(() => {
  if (originalBasePath === undefined) {
    delete process.env.NEXT_PUBLIC_BASE_PATH;
  } else {
    process.env.NEXT_PUBLIC_BASE_PATH = originalBasePath;
  }
});

const post = (over: Record<string, unknown>) => ({
  slug: "x",
  title: "Título",
  description: "Descrição",
  date: "2026-12-06",
  url: "/blog/x/",
  draft: false,
  ...over,
});

const parse = (xml: string) =>
  new XMLParser({ processEntities: true }).parse(xml);

const items = (xml: string) => {
  const raw = parse(xml).rss.channel.item ?? [];
  return Array.isArray(raw) ? raw : [raw];
};

const feed = (posts: ReturnType<typeof post>[]) =>
  buildFeed({
    title: "letsGo",
    link: "https://whaletalent.github.io/letsgo/",
    posts,
  });

test("buildFeed output parses as RSS 2.0 XML", () => {
  const doc = parse(feed([post({})]));
  assert.equal(doc.rss.channel.title, "letsGo");
  assert.equal(doc.rss.channel.link, "https://whaletalent.github.io/letsgo/");
});

test("buildFeed declares version 2.0", () => {
  assert.match(feed([]), /<rss version="2\.0"/);
});

test("buildFeed escapes ampersands and angle brackets", () => {
  const xml = feed([post({ title: "Ida & volta", description: "a < b & c" })]);
  assert.match(xml, /Ida &amp; volta/);
  const [item] = items(xml);
  assert.equal(item.title, "Ida & volta");
  assert.equal(item.description, "a < b & c");
});

test("buildFeed item has absolute link, guid and RFC 822 pubDate", () => {
  const [item] = items(feed([post({ slug: "lisboa", url: "/blog/lisboa/" })]));
  assert.equal(item.link, "https://whaletalent.github.io/letsgo/blog/lisboa/");
  assert.equal(item.guid, item.link);
  assert.equal(item.pubDate, "Sun, 06 Dec 2026 00:00:00 GMT");
});

test("buildFeed never emits a draft", () => {
  const xml = feed([
    post({ slug: "a", url: "/blog/a/" }),
    post({ slug: "d", url: "/blog/d/", draft: true }),
  ]);
  assert.equal(items(xml).length, 1);
  assert.doesNotMatch(xml, /blog\/d\//);
});

test("buildFeed strips control characters illegal in XML 1.0", () => {
  const xml = feed([post({ title: "Ola\u0001 mundo\u000B!" })]);
  const [item] = items(xml);
  assert.equal(item.title, "Ola mundo!");
});

test("filterByCity keeps todas and the city, drops other cities", () => {
  const posts = [
    { slug: "t", cidades: ["todas"] },
    { slug: "b", cidades: ["belem"] },
    { slug: "s", cidades: ["sao-luis"] },
  ];
  assert.deepEqual(
    filterByCity(posts, "belem").map((p) => p.slug),
    ["t", "b"],
  );
});

test("cityFeed produces a parseable feed", () => {
  assert.equal(parse(cityFeed("belem")).rss.channel.language, "pt-BR");
});

test("cityFeed titles the channel with the city display name", () => {
  assert.equal(
    parse(cityFeed("sao-luis")).rss.channel.title,
    "letsGo: saindo de São Luís",
  );
});

test("CITIES lists the city slugs from the data layer", () => {
  assert.deepEqual(
    CITIES,
    getCities().map((c) => c.slug),
  );
  assert.ok(CITIES.includes("belem"));
  assert.ok(CITIES.includes("sao-luis"));
});
