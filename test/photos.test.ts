import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { test } from "node:test";
import { getCities, getDestinations } from "../src/lib/data";
import { cityPhoto, photoSlugs } from "../src/lib/photos";

const places = [...getCities(), ...getDestinations()];

test("every origin city and destination has a photo", () => {
  for (const p of places) {
    assert.ok(cityPhoto(p.slug), `no photo for ${p.slug}`);
  }
});

test("every photo belongs to a known place and its file exists", () => {
  const slugs = new Set(places.map((p) => p.slug));
  for (const slug of photoSlugs()) {
    assert.ok(slugs.has(slug), `photo for unknown slug ${slug}`);
    const photo = cityPhoto(slug)!;
    assert.ok(existsSync(`public${photo.src}`), `missing ${photo.src}`);
    assert.match(photo.unsplash, /^https:\/\/unsplash\.com\/photos\/[\w-]+$/);
    assert.ok(photo.alt.length > 10, `alt text for ${slug} is too short`);
  }
});

test("a slug without a photo gets none", () => {
  assert.equal(cityPhoto("atlantida"), undefined);
});
