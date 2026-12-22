import assert from "node:assert/strict";
import { test } from "node:test";

import { isChunkError } from "./chunk-reload";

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
