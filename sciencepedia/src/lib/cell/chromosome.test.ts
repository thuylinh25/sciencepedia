import { test } from "node:test";
import assert from "node:assert/strict";

import {
  CHROMOSOME_LEVELS,
  CHROMOSOME_NEIGHBORS,
  CHROMOSOME_PAGE,
} from "./chromosome";

test("trải nghiệm nhiễm sắc thể có đúng 5 cấp gói gọn", () => {
  assert.equal(CHROMOSOME_LEVELS.length, 5);
  assert.deepEqual(
    CHROMOSOME_LEVELS.map((l) => l.diameterNm),
    [2, 11, 30, 300, 1400],
  );
});

test("đường kính tăng dần nghiêm ngặt theo cấp", () => {
  for (let i = 1; i < CHROMOSOME_LEVELS.length; i++) {
    assert.ok(
      CHROMOSOME_LEVELS[i].diameterNm > CHROMOSOME_LEVELS[i - 1].diameterNm,
      `${CHROMOSOME_LEVELS[i].id} phải dày hơn cấp trước`,
    );
  }
});

test("mọi cấp đủ hai ngôn ngữ ở mọi trường chữ", () => {
  const localizedFields = ["name", "heading", "body", "annotation", "diameter"] as const;
  for (const level of CHROMOSOME_LEVELS) {
    for (const field of localizedFields) {
      assert.ok(level[field].vi.length > 0, `${level.id}.${field}.vi`);
      assert.ok(level[field].en.length > 0, `${level.id}.${field}.en`);
    }
  }
  for (const field of ["name", "title", "intro"] as const) {
    assert.ok(CHROMOSOME_PAGE[field].vi.length > 0, `page.${field}.vi`);
    assert.ok(CHROMOSOME_PAGE[field].en.length > 0, `page.${field}.en`);
  }
});

test("mọi số liệu đều có nguồn và đủ hai ngôn ngữ", () => {
  for (const level of CHROMOSOME_LEVELS) {
    assert.ok(level.figures.length > 0, `${level.id} phải có ít nhất một số liệu`);
    for (const figure of level.figures) {
      assert.ok(figure.value.length > 0, `${level.id} figure.value`);
      assert.ok(figure.source.length > 0, `${level.id} figure.source`);
      assert.ok(figure.label.vi.length > 0, `${level.id} figure.label.vi`);
      assert.ok(figure.label.en.length > 0, `${level.id} figure.label.en`);
    }
  }
  assert.ok(CHROMOSOME_PAGE.introSource.length > 0);
});

test("cấp nucleosome giữ số liệu đã kiểm chứng: 147 cặp base, 1,65 vòng, 11 nm", () => {
  const nucleosome = CHROMOSOME_LEVELS.find((l) => l.id === "nucleosome");
  assert.ok(nucleosome);
  assert.equal(nucleosome.diameterNm, 11);
  const values = nucleosome.figures.map((f) => f.value);
  assert.ok(values.includes("147"), "147 cặp base (PDB 1EQZ)");
  assert.ok(values.includes("1,65"), "1,65 vòng quấn (PDB 1EQZ)");
  assert.match(nucleosome.body.vi, /147 cặp base/);
});

test("thẻ hành trình cuối trang: trước là DNA, sau là Nhân tế bào", () => {
  assert.equal(CHROMOSOME_NEIGHBORS.previous.href, "/micro-world/dna");
  assert.equal(CHROMOSOME_NEIGHBORS.next.href, "/micro-world/animal-cell");
});
