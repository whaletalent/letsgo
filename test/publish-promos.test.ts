import assert from "node:assert/strict";
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import {
  agentPromosSchema,
  checkPromos,
  runPublishPromos,
} from "../scripts/promos/publish-promos";
import type { GetPage } from "../scripts/context/fetch-sources";

const TODAY = "2026-12-07";
const item = (n: string, extra: Record<string, unknown> = {}) => ({
  title: `Promo ${n}`,
  highlight: `bônus ${n}`,
  url: `https://example.com/${n}`,
  ...extra,
});
const ok: GetPage = async () => ({ status: 200, type: "text/html", text: "" });

test("keeps a reachable item, sets source and checkedAt", async () => {
  const out = await checkPromos([item("a")], ok, TODAY);
  assert.equal(out.length, 1);
  assert.equal(out[0].source, "example.com");
  assert.equal(out[0].checkedAt, TODAY);
});

test("drops non-2xx", async () => {
  const get: GetPage = async () => ({ status: 404, type: "", text: "" });
  assert.deepEqual(await checkPromos([item("a")], get, TODAY), []);
});

test("2xx with a non-HTML type is reachable", async () => {
  const get: GetPage = async () => ({ status: 200, type: "", text: "" });
  assert.equal((await checkPromos([item("a")], get, TODAY)).length, 1);
});

test("redirect to another host: final host is the source, www stripped", async () => {
  const get: GetPage = async () => ({
    status: 200,
    type: "text/html",
    text: "",
    url: "https://www.final.example/x",
  });
  const out = await checkPromos([item("a")], get, TODAY);
  assert.equal(out[0].source, "final.example");
});

test("the card links to the checked final URL, which also drives de-dup", async () => {
  const get: GetPage = async () => ({
    status: 200,
    type: "",
    text: "",
    url: "https://www.final.example/x",
  });
  const out = await checkPromos(
    [
      item("a", { url: "https://bit.ly/a" }),
      item("b", { url: "https://bit.ly/b" }),
    ],
    get,
    TODAY,
  );
  assert.equal(out.length, 1);
  assert.equal(out[0].url, "https://www.final.example/x");
  assert.equal(out[0].source, "final.example");
});

test("only a leading www label is stripped", async () => {
  const get: GetPage = async () => ({
    status: 200,
    type: "",
    text: "",
    url: "https://awww.example.com/",
  });
  assert.equal(
    (await checkPromos([item("a")], get, TODAY))[0].source,
    "awww.example.com",
  );
});

test("drops localhost and private IPs without fetching", async () => {
  let calls = 0;
  const get: GetPage = async (u) => {
    calls++;
    return ok(u);
  };
  const out = await checkPromos(
    [
      item("a", { url: "https://localhost/x" }),
      item("b", { url: "https://10.0.0.1/x" }),
      item("c", { url: "https://[::1]/x" }),
      item("d", { url: "https://192.168.1.5/" }),
    ],
    get,
    TODAY,
  );
  assert.deepEqual(out, []);
  assert.equal(calls, 0);
});

test("drops a redirect to http or to a blocked host", async () => {
  const get: GetPage = async (u) => ({
    status: 200,
    type: "",
    text: "",
    url: u.endsWith("/a") ? "http://example.com/a" : "https://127.0.0.1/b",
  });
  assert.deepEqual(await checkPromos([item("a"), item("b")], get, TODAY), []);
});

test("a thrown get drops only that item", async () => {
  const get: GetPage = async (u) => {
    if (u.endsWith("/a")) throw new Error("timeout");
    return ok(u);
  };
  const out = await checkPromos([item("a"), item("b")], get, TODAY);
  assert.deepEqual(
    out.map((p) => p.url),
    ["https://example.com/b"],
  );
});

test("duplicates collapse by final URL, first wins", async () => {
  const get: GetPage = async () => ({
    status: 200,
    type: "",
    text: "",
    url: "https://example.com/same",
  });
  const out = await checkPromos([item("a"), item("b")], get, TODAY);
  assert.equal(out.length, 1);
  assert.equal(out[0].title, "Promo a");
});

test("expired items are dropped before fetching; today is kept", async () => {
  const seen: string[] = [];
  const get: GetPage = async (u) => {
    seen.push(u);
    return ok(u);
  };
  const out = await checkPromos(
    [item("a", { validUntil: "2026-12-06" }), item("b", { validUntil: TODAY })],
    get,
    TODAY,
  );
  assert.deepEqual(seen, ["https://example.com/b"]);
  assert.equal(out.length, 1);
});

test("keeps the first 8 survivors in order", async () => {
  const items = Array.from({ length: 12 }, (_, i) => item(String(i)));
  const out = await checkPromos(items, ok, TODAY);
  assert.deepEqual(
    out.map((p) => p.title),
    items.slice(0, 8).map((p) => p.title),
  );
});

test("agent schema refuses source, checkedAt, extra keys and >12 items", () => {
  assert.ok(agentPromosSchema.safeParse({ items: [item("a")] }).success);
  assert.ok(
    !agentPromosSchema.safeParse({
      items: [item("a", { source: "evil.com" })],
    }).success,
  );
  assert.ok(
    !agentPromosSchema.safeParse({
      items: [item("a", { checkedAt: "2026-01-01" })],
    }).success,
  );
  assert.ok(!agentPromosSchema.safeParse({ items: [item("a")], x: 1 }).success);
  assert.ok(
    !agentPromosSchema.safeParse({
      items: Array.from({ length: 13 }, (_, i) => item(String(i))),
    }).success,
  );
  assert.ok(
    !agentPromosSchema.safeParse({
      items: [item("a", { url: "http://example.com" })],
    }).success,
  );
});

function setup(content: string) {
  const dir = mkdtempSync(join(tmpdir(), "promos-"));
  const input = join(dir, "in.json");
  writeFileSync(input, content);
  return { input, out: join(dir, "nested", "deep", "out.json") };
}

test("CLI core writes the file, creating the parent directory", async () => {
  const { input, out } = setup(JSON.stringify({ items: [item("a")] }));
  const code = await runPublishPromos(input, out, { get: ok, today: TODAY });
  assert.equal(code, 0);
  const file = JSON.parse(readFileSync(out, "utf8"));
  assert.equal(file.updatedAt, TODAY);
  assert.equal(file.items[0].source, "example.com");
});

test("CLI core with 0 survivors writes nothing and exits 0", async () => {
  const { input, out } = setup(JSON.stringify({ items: [item("a")] }));
  const get: GetPage = async () => ({ status: 404, type: "", text: "" });
  const code = await runPublishPromos(input, out, { get, today: TODAY });
  assert.equal(code, 0);
  assert.equal(existsSync(out), false);
});

test("CLI core: bad JSON or schema exits 1 with no output", async () => {
  for (const content of [
    "{nope",
    JSON.stringify({ items: [item("a", { source: "x.com" })] }),
  ]) {
    const { input, out } = setup(content);
    const code = await runPublishPromos(input, out, { get: ok, today: TODAY });
    assert.equal(code, 1);
    assert.equal(existsSync(out), false);
  }
});
