import assert from "node:assert/strict";
import { test } from "node:test";

import { ASSET_BASE_URL, assetKey, assetUrl, LEGACY_ASSET_BASE_URL } from "./asset";
import { isAllowedImageUrl } from "./utils";

test("URL cũ trong CSDL vẫn ra đúng khoá và được phát lại qua host mới", () => {
  const old = `${LEGACY_ASSET_BASE_URL}/article/James%20Webb.webp`;
  assert.equal(assetKey(old), "article/James Webb.webp");
  assert.equal(assetUrl(assetKey(old)!), `${ASSET_BASE_URL}/article/James%20Webb.webp`);
  assert.equal(assetKey(`${ASSET_BASE_URL}/sky/m31.jpg`), "sky/m31.jpg");
  assert.equal(assetKey("https://example.com/sky/m31.jpg"), null);
});

test("biểu mẫu quản trị nhận ảnh ở cả host mới lẫn host cũ", () => {
  assert.ok(isAllowedImageUrl(`${ASSET_BASE_URL}/a.webp`));
  assert.ok(isAllowedImageUrl(`${LEGACY_ASSET_BASE_URL}/a.webp`));
  assert.ok(!isAllowedImageUrl("https://assets.sciencepedia.vn.evil.com/a.webp"));
});
