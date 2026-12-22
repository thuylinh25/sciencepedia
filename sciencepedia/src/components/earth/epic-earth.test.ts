import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";

/**
 * Tâm đĩa Trái Đất EPIC cố định (Linh báo 2026-12-22: đĩa trông như
 * đang di chuyển xuống khi phát chuỗi khung). Nguyên nhân là animation
 * `epic-float` dịch khung đĩa lên 8px rồi trả xuống theo chu kỳ 11 s.
 * Test khoá: không animation dịch chuyển nào trên khung đĩa, keyframes
 * epic-float không quay lại, chuyển khung chỉ hoà mờ độ mờ.
 */

const read = (rel: string) =>
  readFileSync(path.join(process.cwd(), rel), "utf8");

test("khung đĩa EPIC không có animation dịch chuyển", () => {
  const component = read("src/components/earth/epic-earth.tsx");
  assert.ok(!component.includes("epic-float"), "epic-float đã gỡ khỏi đĩa");
  assert.ok(
    !/animate-\[[^\]]*translate/.test(component),
    "không animation translate trên trang EPIC",
  );
  // Chuyển khung chỉ đổi độ mờ: vị trí/kích thước đĩa không nhảy.
  assert.ok(component.includes("transition-opacity"));
});

test("keyframes epic-float không còn trong globals.css", () => {
  const css = read("src/app/globals.css");
  assert.ok(!css.includes("@keyframes epic-float"));
  // Quầng sáng thở vẫn còn — nó không mang đĩa theo.
  assert.ok(css.includes("@keyframes epic-glow"));
});
