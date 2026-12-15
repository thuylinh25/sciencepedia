import { test } from "node:test";
import assert from "node:assert/strict";

import { isNoindexHost } from "./host-robots";

/** Batch 0 (delta audit A4): workers.dev noindex tới lúc cắt domain. */

test("host workers.dev thì noindex, kể cả kèm cổng và chữ hoa", () => {
  assert.equal(
    isNoindexHost("sciencepedia.lethuylinh25.workers.dev"),
    true,
  );
  assert.equal(isNoindexHost("Sciencepedia.Workers.Dev:443"), true);
});

test("domain thật, Vercel và local không bị noindex oan", () => {
  assert.equal(isNoindexHost("sciencepedia-sciencepedia.vercel.app"), false);
  assert.equal(isNoindexHost("sciencepedia.vn"), false);
  assert.equal(isNoindexHost("localhost:3000"), false);
  assert.equal(isNoindexHost("workers.dev.evil.example"), false);
  assert.equal(isNoindexHost(null), false);
  assert.equal(isNoindexHost(undefined), false);
});
