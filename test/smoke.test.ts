import assert from "node:assert/strict";
import { test } from "node:test";
import nextConfig from "../next.config";

test("next config exports a static site with trailing slashes", () => {
  assert.equal(nextConfig.output, "export");
  assert.equal(nextConfig.trailingSlash, true);
});
