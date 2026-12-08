import { test } from "node:test";
import assert from "node:assert/strict";

import {
  DNA_HBOND_COUNT,
  DNA_PAIR_COUNT,
  DNA_SEQUENCE,
  baseAt,
  baseId,
  emphasisedMeshes,
  focusBoundsKey,
  pairHbondCount,
  pairIndexOf,
  pairPartnerLetter,
  partnerOf,
} from "./dna-experience";

test("trình tự 1BNA là CGCGAATTCGCG, 12 cặp, tự bù (reverse-complement)", () => {
  assert.equal(DNA_SEQUENCE, "CGCGAATTCGCG");
  assert.equal(DNA_SEQUENCE.length, DNA_PAIR_COUNT);
  // 1BNA nổi tiếng là chuỗi TỰ BÙ: đọc ngược + bù A↔T, G↔C thì ra chính nó —
  // nhờ vậy hai mạch mang cùng một trình tự khi đọc theo chiều 5'→3'.
  const revComp = [...DNA_SEQUENCE]
    .reverse()
    .map((c) => pairPartnerLetter(c as "A" | "T" | "G" | "C"))
    .join("");
  assert.equal(revComp, DNA_SEQUENCE);
});

test("baseAt đọc đúng từng vị trí trên cả hai mạch", () => {
  for (let pos = 1; pos <= 12; pos++) {
    assert.equal(baseAt(1, pos), DNA_SEQUENCE[pos - 1]);
    assert.equal(baseAt(2, pos), DNA_SEQUENCE[pos - 1]);
  }
});

test("partnerOf: mạch 1 vị trí i cặp với mạch 2 vị trí 13-i (và ngược lại)", () => {
  assert.deepEqual(partnerOf(1, 1), { strand: 2, position: 12 });
  assert.deepEqual(partnerOf(1, 12), { strand: 2, position: 1 });
  assert.deepEqual(partnerOf(2, 12), { strand: 1, position: 1 });
  // Base của đối tác luôn là base bù theo quy tắc Watson–Crick
  for (let pos = 1; pos <= 12; pos++) {
    const p = partnerOf(1, pos);
    assert.equal(baseAt(p.strand, p.position), pairPartnerLetter(baseAt(1, pos)));
  }
});

test("pairIndexOf nhất quán với partnerOf", () => {
  for (let pos = 1; pos <= 12; pos++) {
    assert.equal(pairIndexOf(1, pos), pos);
    assert.equal(pairIndexOf(2, pos), 13 - pos);
    const p = partnerOf(1, pos);
    assert.equal(pairIndexOf(p.strand, p.position), pos);
  }
});

test("tổng liên kết hydro = 32: 8 cặp GC x 3 + 4 cặp AT x 2", () => {
  let total = 0;
  for (let i = 1; i <= 12; i++) total += pairHbondCount(baseAt(1, i));
  assert.equal(total, DNA_HBOND_COUNT);
  assert.equal(DNA_HBOND_COUNT, 32);
});

test("emphasisedMeshes: từng kiểu focus cho đúng tập mesh", () => {
  assert.deepEqual([...emphasisedMeshes({ kind: "backbone" })], ["backbone"]);
  assert.deepEqual([...emphasisedMeshes({ kind: "hbonds" })], ["hbonds"]);
  assert.equal(emphasisedMeshes({ kind: "bases" }).size, 24);
  // Loại A: vị trí 5, 6 trên cả hai mạch
  assert.deepEqual(
    [...emphasisedMeshes({ kind: "type", letter: "A" })].sort(),
    ["s1-5", "s1-6", "s2-5", "s2-6"],
  );
  // Loại G: vị trí 2, 4, 10, 12
  assert.equal(emphasisedMeshes({ kind: "type", letter: "G" }).size, 8);
  // Một base: chính nó + đối tác bắt cặp
  assert.deepEqual(
    [...emphasisedMeshes({ kind: "base", strand: 1, position: 5 })].sort(),
    ["s1-5", "s2-8"],
  );
  // Một cặp: hai base của cặp
  assert.deepEqual(
    [...emphasisedMeshes({ kind: "pair", index: 6 })].sort(),
    ["s1-6", "s2-7"],
  );
  assert.equal(baseId(2, 8), "s2-8");
});

test("focusBoundsKey khớp tên node/khoá bounds trong GLB", () => {
  assert.equal(focusBoundsKey({ kind: "backbone" }), "backbone");
  assert.equal(focusBoundsKey({ kind: "hbonds" }), "hbonds");
  assert.equal(focusBoundsKey({ kind: "bases" }), "__bases");
  assert.equal(focusBoundsKey({ kind: "type", letter: "C" }), "type-c");
  assert.equal(focusBoundsKey({ kind: "base", strand: 2, position: 3 }), "s2-3");
  assert.equal(focusBoundsKey({ kind: "pair", index: 9 }), "pair-9");
});
