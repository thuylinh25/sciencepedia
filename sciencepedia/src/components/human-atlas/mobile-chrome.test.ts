import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";

/**
 * Chrome Atlas điện thoại cố định px (Linh chụp trong Facebook
 * 2026-12-22: khung điều hướng cao, mô hình nhỏ). Nút rem phình theo
 * phóng chữ hệ thống — rail 10 nút và thanh dưới cao vọt. Khóa ở mức
 * nguồn: nút chạm đúng 44px, thanh dưới 48px một hàng tràn hết bề ngang, chữ
 * chrome cố định, mô hình lấp 80% sân khấu điện thoại trọn đầu–chân.
 */
const read = (rel: string) =>
  readFileSync(path.join(process.cwd(), rel), "utf8");

test("chrome Atlas điện thoại px cố định, chạm tối thiểu 44px", () => {
  const atlas = read("src/components/human-atlas/human-atlas.tsx");
  assert.ok(atlas.includes("atlas-phone:size-[44px]"), "nút chrome 44px cố định");
  assert.ok(atlas.includes("atlas-phone:h-[48px]"), "thanh Tách lớp thấp một hàng 48px");
  assert.ok(
    atlas.includes("atlas-phone:right-[8px]") && !atlas.includes("atlas-phone:right-20"),
    "thanh dưới tràn hết bề ngang, không chừa khoảng trợ lý AI đã gỡ",
  );
  assert.ok(atlas.includes("atlas-phone:text-chrome"), "chữ thanh dưới cố định px");
  assert.ok(atlas.includes("atlas-phone:top-[62px]"), "rail neo dưới hàng nút trên bằng px");
});

test("mô hình Atlas điện thoại trọn đầu tới chân, chỉ icon mắt mặc định", () => {
  const scene = read("src/components/human-atlas/anatomy-scene.tsx");
  assert.ok(scene.includes("w < 768 ? 0.8"), "FILL điện thoại 80% sân khấu, đầu không khuyết");
  assert.ok(scene.includes("rect.w < 768 ? 0.05"), "PAD điện thoại 5% mỗi đầu");
  const atlas = read("src/components/human-atlas/human-atlas.tsx");
  assert.ok(atlas.includes("chromeOpen"), "Atlas điện thoại mặc định chỉ icon mắt");
  assert.ok(atlas.includes("atlas-phone:hidden"), "chrome Atlas ẩn mặc định trên điện thoại");
});
