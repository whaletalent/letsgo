import assert from "node:assert/strict";
import { test } from "node:test";
import { labelArgs } from "../scripts/sync-labels";

test("labelArgs builds a gh label create call with the hex color without #", () => {
  assert.deepEqual(
    labelArgs({
      name: "pauta-proposta",
      color: "#F6C453",
      description: "Pauta proposta por um agente",
    }),
    [
      "label",
      "create",
      "pauta-proposta",
      "--color",
      "F6C453",
      "--description",
      "Pauta proposta por um agente",
      "--force",
    ],
  );
});

test("labelArgs accepts a color already without #", () => {
  const args = labelArgs({ name: "agente", color: "F2603F", description: "d" });
  assert.equal(args[args.indexOf("--color") + 1], "F2603F");
});

test("labelArgs keeps the description as a single argument", () => {
  const description = "Sugestão enviada por um leitor, com espaços";
  const args = labelArgs({
    name: "sugestao-leitor",
    color: "#E9E4DB",
    description,
  });
  assert.equal(args[args.indexOf("--description") + 1], description);
});
