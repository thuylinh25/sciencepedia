import assert from "node:assert/strict";
import { test } from "node:test";

import { ELEMENTS } from "./elements";
import { isGridNavKey, nextElementNumber } from "./grid-nav";

/**
 * A11Y-04 (audit UX 2026-12-15): điều hướng phím mũi tên trong lưới
 * bảng tuần hoàn phải theo hình học thật (hàng/cột + khe trống + dãy
 * f tách rời), không cộng/trừ số thứ tự như cách cũ.
 */

test("ngang: nhảy qua khoảng trống trong cùng hàng, hết hàng thì đứng yên", () => {
  assert.equal(nextElementNumber(1, "ArrowRight"), 2); // H (1,1) → He (18,1)
  assert.equal(nextElementNumber(2, "ArrowLeft"), 1); // He → H
  assert.equal(nextElementNumber(4, "ArrowRight"), 5); // Be (2,2) → B (13,2)
  assert.equal(nextElementNumber(2, "ArrowRight"), 2); // He cuối hàng 1
  assert.equal(nextElementNumber(3, "ArrowLeft"), 3); // Li đầu hàng 2
  assert.equal(nextElementNumber(56, "ArrowRight"), 72); // Ba (2,6) → Hf (4,6), qua ô giữ chỗ 57–70
  assert.equal(nextElementNumber(71, "ArrowRight"), 71); // Lu (17,9) cuối dãy Lantan
});

test("dọc: cùng cột, nối bảng chính với dãy f qua khe hở", () => {
  assert.equal(nextElementNumber(2, "ArrowDown"), 10); // He (18,1) → Ne (18,2)
  assert.equal(nextElementNumber(56, "ArrowDown"), 88); // Ba (2,6) → Ra (2,7), không phải Ac
  assert.equal(nextElementNumber(39, "ArrowDown"), 57); // Y (3,5) → La (3,9), qua ô giữ chỗ + khe hàng 8
  assert.equal(nextElementNumber(57, "ArrowUp"), 39); // La → Y
  assert.equal(nextElementNumber(57, "ArrowDown"), 89); // La (3,9) → Ac (3,10)
  assert.equal(nextElementNumber(71, "ArrowUp"), 117); // Lu (17,9) → Ts (17,7)
  assert.equal(nextElementNumber(1, "ArrowUp"), 1); // H đỉnh cột 1
  assert.equal(nextElementNumber(118, "ArrowDown"), 118); // Og đáy cột 18
  assert.equal(nextElementNumber(103, "ArrowDown"), 103); // Lr đáy dãy Actini
});

test("Home/End: đầu/cuối hàng; Ctrl+Home/End: đầu/cuối toàn bảng", () => {
  assert.equal(nextElementNumber(10, "Home"), 3); // Ne → Li (hàng 2)
  assert.equal(nextElementNumber(3, "End"), 10); // Li → Ne
  assert.equal(nextElementNumber(60, "Home"), 57); // Nd → La (dãy Lantan)
  assert.equal(nextElementNumber(60, "End"), 71); // Nd → Lu
  assert.equal(nextElementNumber(60, "Home", true), 1);
  assert.equal(nextElementNumber(60, "End", true), 118);
});

test("mọi ô: đích điều hướng luôn cùng hàng (ngang) hoặc cùng cột (dọc)", () => {
  const byNumber = new Map(ELEMENTS.map((e) => [e.number, e]));
  for (const element of ELEMENTS) {
    for (const key of ["ArrowLeft", "ArrowRight"] as const) {
      const target = byNumber.get(nextElementNumber(element.number, key));
      assert.equal(target?.ypos, element.ypos, `${element.symbol} ${key}`);
    }
    for (const key of ["ArrowUp", "ArrowDown"] as const) {
      const target = byNumber.get(nextElementNumber(element.number, key));
      assert.equal(target?.xpos, element.xpos, `${element.symbol} ${key}`);
    }
  }
});

test("chỉ sáu phím điều hướng được nhận", () => {
  for (const key of ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Home", "End"])
    assert.equal(isGridNavKey(key), true, key);
  for (const key of ["Enter", " ", "Tab", "a", "PageDown"])
    assert.equal(isGridNavKey(key), false, key);
});
