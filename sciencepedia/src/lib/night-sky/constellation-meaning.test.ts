import { test } from "node:test";
import assert from "node:assert/strict";

import { SKY_CATALOG } from "./catalog";
import {
  CONSTELLATION_MEANINGS,
  constellationMeaning,
} from "./constellation-meaning";

/**
 * Ý nghĩa chòm sao (2026-12-14): mọi chòm chọn được đều phải có phần
 * giải thích song ngữ — thẻ thông tin không được quay lại đoạn chữ
 * mẫu chung chung cho bất kỳ chòm nào.
 */

const constellations = SKY_CATALOG.filter((e) => e.type === "constellation");

test("danh mục có đủ 88 chòm sao", () => {
  assert.equal(constellations.length, 88);
});

test("mọi chòm đều có ý nghĩa song ngữ không rỗng", () => {
  for (const entry of constellations) {
    const meaning = constellationMeaning(entry.id);
    assert.ok(meaning, `${entry.id}: thiếu ý nghĩa`);
    for (const field of [
      "originVi",
      "originEn",
      "brightestVi",
      "brightestEn",
    ] as const) {
      assert.ok(
        meaning[field].trim().length > 20,
        `${entry.id}: ${field} quá ngắn/rỗng`,
      );
    }
    // Trường tuỳ chọn phải đi theo cặp song ngữ.
    assert.equal(
      Boolean(meaning.notableVi),
      Boolean(meaning.notableEn),
      `${entry.id}: notable lệch cặp VI/EN`,
    );
    assert.equal(
      Boolean(meaning.tipVi),
      Boolean(meaning.tipEn),
      `${entry.id}: tip lệch cặp VI/EN`,
    );
  }
});

test("không có mục ý nghĩa thừa ngoài 88 chòm", () => {
  const slugs = new Set(constellations.map((e) => e.id.slice("const-".length)));
  for (const slug of Object.keys(CONSTELLATION_MEANINGS)) {
    assert.ok(slugs.has(slug), `${slug}: không thuộc danh mục chòm`);
  }
  assert.equal(Object.keys(CONSTELLATION_MEANINGS).length, 88);
});

test("id không phải chòm sao thì không có ý nghĩa", () => {
  assert.equal(constellationMeaning("sun"), undefined);
  assert.equal(constellationMeaning("const-khong-co"), undefined);
});
