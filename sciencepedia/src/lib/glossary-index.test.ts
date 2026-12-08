import { test } from "node:test";
import assert from "node:assert/strict";

import {
  glossaryGroupLetter,
  groupGlossaryTerms,
  matchesGlossaryQuery,
  type GlossaryIndexEntry,
} from "./glossary-index";

const entry = (term: string, extra: Partial<GlossaryIndexEntry> = {}) => ({
  slug: term,
  term,
  termAlt: "",
  shortDef: "",
  category: null,
  ...extra,
});

test("chữ cái nhóm: Ă Â Đ Ê Ô Ơ Ư là chữ riêng, dấu thanh bị bỏ", () => {
  assert.equal(glossaryGroupLetter("Ánh sáng khả kiến"), "A");
  assert.equal(glossaryGroupLetter("Ăng-ten"), "Ă");
  assert.equal(glossaryGroupLetter("Ấu trùng"), "Â");
  assert.equal(glossaryGroupLetter("Động lượng góc"), "Đ");
  assert.equal(glossaryGroupLetter("Ếch"), "Ê");
  assert.equal(glossaryGroupLetter("Ô nhiễm"), "Ô");
  assert.equal(glossaryGroupLetter("Ớt"), "Ơ");
  assert.equal(glossaryGroupLetter("Ứng dụng"), "Ư");
});

test("chữ cái nhóm: chữ Latin thường và các trường hợp biên", () => {
  assert.equal(glossaryGroupLetter("CRISPR"), "C");
  assert.equal(glossaryGroupLetter("Joule"), "J");
  assert.equal(glossaryGroupLetter("  Tế bào"), "T");
  assert.equal(glossaryGroupLetter(""), "#");
  assert.equal(glossaryGroupLetter("3D"), "#");
});

test("gom nhóm theo thứ tự bảng chữ cái tiếng Việt: D trước Đ", () => {
  const groups = groupGlossaryTerms(
    [entry("Động lượng góc"), entry("Dao động"), entry("Ánh sáng"), entry("Bồi tụ")],
    "vi",
  );
  assert.deepEqual(
    groups.map((g) => g.letter),
    ["A", "B", "D", "Đ"],
  );
  assert.deepEqual(
    groups.map((g) => g.entries.map((e) => e.term)),
    [["Ánh sáng"], ["Bồi tụ"], ["Dao động"], ["Động lượng góc"]],
  );
});

test("lọc không dấu, khớp cả tên ở locale còn lại và định nghĩa", () => {
  const dongLuong = entry("Động lượng góc", {
    termAlt: "Angular momentum",
    shortDef: "Đại lượng vật lý đặc trưng cho chuyển động quay.",
  });
  assert.equal(matchesGlossaryQuery(dongLuong, "dong luong"), true);
  assert.equal(matchesGlossaryQuery(dongLuong, "angular"), true);
  assert.equal(matchesGlossaryQuery(dongLuong, "chuyen dong quay"), true);
  assert.equal(matchesGlossaryQuery(dongLuong, ""), true);
  assert.equal(matchesGlossaryQuery(dongLuong, "te bao"), false);
});
