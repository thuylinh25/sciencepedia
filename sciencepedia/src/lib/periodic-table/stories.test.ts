import assert from "node:assert/strict";
import { test } from "node:test";

import { ELEMENT_BY_SYMBOL } from "./elements";
import { DISCOVERY_STORIES } from "./stories";

test("mỗi chuyện gắn với một nguyên tố thật, không trùng ký hiệu", () => {
  const symbols = DISCOVERY_STORIES.map((s) => s.symbol);
  assert.equal(new Set(symbols).size, symbols.length);
  for (const symbol of symbols) {
    assert.ok(ELEMENT_BY_SYMBOL.has(symbol), symbol);
  }
});

test("đủ nội dung song ngữ để hiện trong chi tiết nguyên tố", () => {
  for (const story of DISCOVERY_STORIES) {
    for (const field of [
      story.year,
      story.titleVi,
      story.titleEn,
      story.bodyVi,
      story.bodyEn,
      story.factVi,
      story.factEn,
    ]) {
      assert.ok(field.trim().length > 0, story.symbol);
    }
  }
});
