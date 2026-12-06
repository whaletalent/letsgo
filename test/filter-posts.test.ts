import assert from "node:assert/strict";
import { test } from "node:test";
import {
  filterPosts,
  type PostFilters,
  type PostSummary,
} from "../src/lib/filter-posts";

const post = (over: Partial<PostSummary>): PostSummary => ({
  slug: "x",
  title: "Título",
  description: "Descrição",
  pillar: "milhas",
  format: "guia",
  date: "2026-01-01",
  readingMinutes: 5,
  url: "/blog/x/",
  ...over,
});

const posts = [
  post({
    slug: "a",
    title: "Lísboa barata",
    pillar: "destinos",
    readingMinutes: 12,
  }),
  post({
    slug: "b",
    title: "Milhas básicas",
    pillar: "milhas",
    readingMinutes: 3,
  }),
  post({
    slug: "c",
    title: "Resgate",
    description: "Sobre lisboa",
    format: "testei",
    readingMinutes: 7,
  }),
];
const all: PostFilters = {
  pillar: "todos",
  format: "todos",
  q: "",
  sort: "recent",
};

test("pillar todos returns everything", () => {
  assert.equal(filterPosts(posts, all).length, 3);
});

test("pillar and format narrow the list", () => {
  assert.deepEqual(
    filterPosts(posts, { ...all, pillar: "milhas", format: "testei" }).map(
      (p) => p.slug,
    ),
    ["c"],
  );
});

test("search ignores case and accents, in title and description", () => {
  assert.deepEqual(
    filterPosts(posts, { ...all, q: "LISBOA" }).map((p) => p.slug),
    ["a", "c"],
  );
  assert.equal(filterPosts(posts, { ...all, q: "  lísboa " }).length, 2);
});

test("no match returns an empty list", () => {
  assert.deepEqual(filterPosts(posts, { ...all, pillar: "datas" }), []);
  assert.deepEqual(filterPosts(posts, { ...all, q: "zzz" }), []);
});

test("sort read orders by reading time ascending without mutating input", () => {
  const out = filterPosts(posts, { ...all, sort: "read" });
  assert.deepEqual(
    out.map((p) => p.slug),
    ["b", "c", "a"],
  );
  assert.deepEqual(
    posts.map((p) => p.slug),
    ["a", "b", "c"],
  );
});
