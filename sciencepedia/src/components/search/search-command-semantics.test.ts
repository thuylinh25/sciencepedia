import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { test } from "node:test";

/**
 * A11Y-03 (audit UX 2026-12-15): hộp ⌘K phải theo pattern combobox
 * của ARIA APG — khoá ở tầng mã nguồn như các test quyết định khác
 * của repo (không có DOM test runner), để một lần sửa giao diện sau
 * này không lặng lẽ gỡ mất ngữ nghĩa trình đọc màn hình.
 */

const source = readFileSync(
  path.join(process.cwd(), "src/components/search/search-command.tsx"),
  "utf8",
);

test("input là combobox có nhãn, expanded/controls/activedescendant", () => {
  assert.match(source, /role="combobox"/);
  assert.match(source, /aria-label=\{t\("quickSearch"\)\}/);
  assert.match(source, /aria-expanded=\{expanded\}/);
  assert.match(source, /aria-controls=\{expanded \? listboxId : undefined\}/);
  assert.match(
    source,
    /aria-activedescendant=\{expanded \? optionId\(activeIndex\) : undefined\}/,
  );
  assert.match(source, /aria-autocomplete="list"/);
});

test("kết quả là listbox/option, không còn nút tab riêng từng kết quả", () => {
  assert.match(source, /role="listbox"/);
  assert.equal(source.match(/role="option"/g)?.length, 2);
  assert.equal(source.match(/aria-selected=\{index === activeIndex\}/g)?.length, 2);
  // Chỉ còn một <button> trong hộp: nút chân "kết quả cho…" đi trang
  // /search đầy đủ — kết quả không còn là điểm dừng Tab chồng lên
  // điều hướng mũi tên.
  assert.equal(source.match(/<button/g)?.length, 1);
});

test("trạng thái tải/số kết quả/không kết quả qua vùng status", () => {
  assert.match(source, /role="status"/);
  assert.match(source, /t\("loading"\)/);
  assert.match(source, /t\("resultCount", \{ count: items\.length \}\)/);
});

test("phím: mũi tên đổi mục active, Escape đóng, Enter mở mục active", () => {
  assert.match(source, /event\.key === "ArrowDown"/);
  assert.match(source, /event\.key === "ArrowUp"/);
  assert.match(source, /event\.key === "Escape"/);
  assert.match(source, /event\.key === "Enter"/);
});
