import assert from "node:assert/strict";
import test from "node:test";

import { siteBaseUrl } from "./utils";

test("host triển khai tạm quy về tên miền chính thức", () => {
  assert.equal(
    siteBaseUrl("https://sciencepedia-sciencepedia.vercel.app"),
    "https://sciencepedia.vn",
  );
  assert.equal(
    siteBaseUrl("https://sciencepedia.lethuylinh25.workers.dev"),
    "https://sciencepedia.vn",
  );
});

test("tên miền thật và local giữ nguyên", () => {
  assert.equal(siteBaseUrl("https://sciencepedia.vn"), "https://sciencepedia.vn");
  assert.equal(siteBaseUrl("http://localhost:3000"), "http://localhost:3000");
  assert.equal(siteBaseUrl(undefined), "http://localhost:3000");
});
