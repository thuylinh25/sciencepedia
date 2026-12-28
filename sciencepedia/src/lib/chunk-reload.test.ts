import assert from "node:assert/strict";
import { test } from "node:test";

import { freshUrl, isChunkError, mayReload, withoutFreshParam } from "./chunk-reload";

function err(name: string, message: string): Error {
  const e = new Error(message);
  e.name = name;
  return e;
}

test("nhận ChunkLoadError của Chrome/webpack", () => {
  assert.equal(
    isChunkError(err("ChunkLoadError", "Loading chunk 123 failed.")),
    true,
  );
});

test("nhận lỗi import module của Safari và Firefox", () => {
  assert.equal(
    isChunkError(err("TypeError", "Importing a module script failed.")),
    true,
  );
  assert.equal(
    isChunkError(err("TypeError", "error loading dynamically imported module")),
    true,
  );
});

test("không nhận lỗi runtime thường — tải lại không chữa được chúng", () => {
  assert.equal(
    isChunkError(err("TypeError", "Cannot read properties of undefined")),
    false,
  );
  assert.equal(isChunkError(err("Error", "WebGL context lost")), false);
});

test("tải lại bằng địa chỉ khác khoá đệm, rồi trả về đúng địa chỉ cũ", () => {
  const href = "https://sciencepedia.vn/vi/zoom?mode=dual#x";
  const fresh = freshUrl(href, 1);
  assert.notEqual(fresh, href);
  assert.equal(new URL(fresh).searchParams.get("mode"), "dual");
  assert.equal(withoutFreshParam(fresh), href);
  assert.equal(withoutFreshParam(href), href);
});

test("không quay vòng tải lại, nhưng lần deploy sau vẫn tự chữa được", () => {
  assert.equal(mayReload(null, 1_000_000), true);
  assert.equal(mayReload("1000000", 1_005_000), false);
  assert.equal(mayReload("1000000", 1_100_000), true);
  // "1" là cờ kiểu cũ còn sót trong phiên đang mở.
  assert.equal(mayReload("1", 1_100_000), true);
});
