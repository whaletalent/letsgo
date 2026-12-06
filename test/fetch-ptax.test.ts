import assert from "node:assert/strict";
import { cpSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { buildPtaxFile, fetchPtax, ptaxUrl } from "../scripts/fetch-ptax";
import { loadDataset } from "../src/lib/data";

const quote = (v: number) => ({ value: [{ cotacaoVenda: v }] });

test("ptaxUrl uses the Olinda CotacaoDolarDia endpoint with MM-DD-YYYY", () => {
  const url = ptaxUrl("2026-12-04");
  assert.ok(url.includes("CotacaoDolarDia(dataCotacao=@dataCotacao)"));
  assert.ok(url.includes("?@dataCotacao='12-04-2026'"));
  assert.match(url, /^https:\/\/olinda\.bcb\.gov\.br\/\S+$/);
});

test("fetchPtax walks back from a Saturday to Friday's sell rate", async () => {
  const calls: string[] = [];
  const get = async (url: string) => {
    calls.push(url);
    return url.includes("'12-04-2026'") ? quote(5.4321) : { value: [] };
  };
  const got = await fetchPtax("2026-12-05", get);
  assert.deepEqual(got, { date: "2026-12-04", rate: 5.4321 });
  assert.equal(calls.length, 2);
  assert.ok(calls[0].includes("'12-05-2026'"));
});

test("fetchPtax uses today when the quote is already out", async () => {
  const got = await fetchPtax("2026-12-04", async () => quote(5.5));
  assert.deepEqual(got, { date: "2026-12-04", rate: 5.5 });
});

test("fetchPtax gives up after 7 days", async () => {
  let n = 0;
  const get = async () => {
    n++;
    return { value: [] };
  };
  await assert.rejects(fetchPtax("2026-12-05", get), /No PTAX in 7 days/);
  assert.equal(n, 7);
});

test("fetchPtax rejects an unexpected response instead of guessing", async () => {
  await assert.rejects(
    fetchPtax("2026-12-04", async () => ({ value: [{ cotacaoVenda: "x" }] })),
    /Unexpected PTAX response/,
  );
  await assert.rejects(fetchPtax("2026-12-04", async () => null));
});

test("fetchPtax propagates a failing request", async () => {
  await assert.rejects(
    fetchPtax("2026-12-04", async () => {
      throw new Error("HTTP 500");
    }),
    /HTTP 500/,
  );
});

test("buildPtaxFile output round-trips through loadDataset as verified", () => {
  const file = buildPtaxFile({ rate: 5.4321, date: "2026-12-04" });
  assert.equal(file.verified, true);
  assert.equal(file.source, ptaxUrl("2026-12-04"));
  const dir = mkdtempSync(join(tmpdir(), "ptax-"));
  try {
    cpSync(join(process.cwd(), "data"), dir, { recursive: true });
    mkdirSync(join(dir, "generated"), { recursive: true });
    writeFileSync(join(dir, "generated", "ptax.json"), JSON.stringify(file));
    const ds = loadDataset(dir);
    assert.deepEqual(ds.ptax, { ...file, fallback: false });
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
