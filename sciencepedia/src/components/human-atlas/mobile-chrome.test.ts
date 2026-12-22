import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";

/**
 * Chrome Atlas điện thoại cố định px (Linh chụp trong Facebook
 * 2026-12-22: khung điều hướng cao, mô hình nhỏ). Nút rem phình theo
 * phóng chữ hệ thống — rail 10 nút và thanh dưới cao vọt. Khóa ở mức
 * nguồn: nút chạm đúng 44px, thanh dưới 52px tràn hết bề ngang, chữ
 * chrome cố định, mô hình lấp 88% sân khấu điện thoại.
 */
const read = (rel: string) =>
  readFileSync(path.join(process.cwd(), rel), "utf8");

test("chrome Atlas điện thoại px cố định, chạm tối thiểu 44px", () => {
  const atlas = read("src/components/human-atlas/human-atlas.tsx");
  assert.ok(atlas.includes("atlas-phone:size-[44px]"), "nút chrome 44px cố định");
  assert.ok(atlas.includes("atlas-phone:h-[52px]"), "thanh dưới cao 52px cố định");
  assert.ok(
    atlas.includes("atlas-phone:right-[8px]") && !atlas.includes("atlas-phone:right-20"),
    "thanh dưới tràn hết bề ngang, không chừa khoảng trợ lý AI đã gỡ",
  );
  assert.ok(atlas.includes("atlas-phone:text-chrome"), "chữ thanh dưới cố định px");
  assert.ok(atlas.includes("atlas-phone:top-[62px]"), "rail neo dưới hàng nút trên bằng px");
});

test("mô hình Atlas điện thoại lấp gần trọn vùng trống", () => {
  const scene = read("src/components/human-atlas/anatomy-scene.tsx");
  assert.ok(scene.includes("w < 768 ? 0.88"), "FILL điện thoại 88% sân khấu");
  assert.ok(scene.includes("rect.w < 768 ? 0.025"), "PAD điện thoại 2,5% mỗi đầu");
});
