import { describe, expect, it } from "vitest";

import { isChunkError } from "./chunk-reload";

function err(name: string, message: string): Error {
  const e = new Error(message);
  e.name = name;
  return e;
}

describe("isChunkError", () => {
  it("nhận ChunkLoadError của Chrome/webpack", () => {
    expect(
      isChunkError(err("ChunkLoadError", "Loading chunk 123 failed.")),
    ).toBe(true);
  });

  it("nhận lỗi import module của Safari và Firefox", () => {
    expect(
      isChunkError(err("TypeError", "Importing a module script failed.")),
    ).toBe(true);
    expect(
      isChunkError(
        err("TypeError", "error loading dynamically imported module"),
      ),
    ).toBe(true);
  });

  it("không nhận lỗi runtime thường — tải lại không chữa được chúng", () => {
    expect(
      isChunkError(err("TypeError", "Cannot read properties of undefined")),
    ).toBe(false);
    expect(isChunkError(err("Error", "WebGL context lost"))).toBe(false);
  });
});
