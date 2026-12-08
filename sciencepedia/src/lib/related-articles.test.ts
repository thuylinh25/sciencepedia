import { test } from "node:test";
import assert from "node:assert/strict";

import {
  pickRelated,
  scoreRelated,
  type RelatedCandidate,
} from "./related-articles";

const cand = (
  slug: string,
  categorySlug: string,
  tagSlugs: string[],
  views = 0,
): RelatedCandidate => ({ slug, views, categorySlug, tagSlugs });

test("scoreRelated: danh mục 2 điểm, mỗi thẻ 1 điểm", () => {
  const spec = { categories: ["mien-dich"], tags: ["vi-sinh-vat", "y-hoc"] };
  assert.equal(scoreRelated(cand("a", "mien-dich", ["vi-sinh-vat"]), spec), 3);
  assert.equal(scoreRelated(cand("b", "sinh-ly", ["vi-sinh-vat"]), spec), 1);
  assert.equal(scoreRelated(cand("c", "sinh-ly", []), spec), 0);
});

test("pickRelated: bài chỉ khớp một thẻ rộng bị loại khi mô hình có danh mục", () => {
  // Mô phỏng đúng kho thật: bài miễn dịch khớp cả danh mục lẫn thẻ,
  // hai bài hệ vi sinh đường ruột chỉ khớp thẻ "vi-sinh-vat".
  const spec = { categories: ["mien-dich"], tags: ["vi-sinh-vat"] };
  const out = pickRelated(
    [
      cand("he-mien-dich", "mien-dich", ["vi-sinh-vat"], 10),
      cand("nhin-an", "sinh-ly", ["vi-sinh-vat"], 99),
      cand("he-vi-sinh", "sinh-ly", ["vi-sinh-vat"], 98),
    ],
    spec,
  );
  assert.deepEqual(
    out.map((c) => c.slug),
    ["he-mien-dich"],
  );
});

test("pickRelated: mô hình chỉ khai thẻ thì khớp một thẻ cũng được nhận", () => {
  const spec = { categories: [], tags: ["nao-bo"] };
  const out = pickRelated(
    [cand("giac-ngu", "giac-ngu", ["nao-bo"], 50), cand("khac", "vat-ly", [], 99)],
    spec,
  );
  assert.deepEqual(
    out.map((c) => c.slug),
    ["giac-ngu"],
  );
});

test("pickRelated: sắp theo điểm rồi lượt xem, cắt ở limit", () => {
  const spec = { categories: ["di-truyen"], tags: ["dna"] };
  const out = pickRelated(
    [
      cand("a", "di-truyen", ["dna"], 5),
      cand("b", "tien-hoa", ["dna"], 50),
      cand("c", "di-truyen", [], 30),
      cand("d", "di-truyen", ["dna"], 9),
    ],
    spec,
    3,
  );
  assert.deepEqual(
    out.map((c) => c.slug),
    ["d", "a", "c"],
  );
});

test("pickRelated: không bài nào đạt ngưỡng thì rỗng (trang không hiện khối)", () => {
  const spec = { categories: ["te-bao-va-phan-tu"], tags: [] };
  const out = pickRelated([cand("a", "vat-ly", [], 10)], spec);
  assert.deepEqual(out, []);
});
