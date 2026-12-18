import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";

/**
 * Thẻ hub Thế giới vi mô không được tự phóng to khi cuộn tới
 * (Linh báo 2026-12-18: "vẫn bị lỗi vừa scroll đến thì to").
 *
 * Nguyên nhân: ảnh tĩnh của thẻ có `group-hover:scale-105`. Cuộn
 * trang đưa thẻ vào dưới con trỏ chuột đứng yên cũng kích hoạt
 * hover, nên ảnh to lên 5% trong 500ms đúng lúc thẻ vừa vào khung,
 * rồi lớp 3D sống mờ dần phủ lên ở cỡ thường — đọc thành mô hình
 * to lên rồi thu nhỏ. Thẻ phải vào khung ở đúng cỡ cuối, chuyển
 * cảnh duy nhất là mờ dần của lớp 3D (đã tắt khi reduced-motion).
 */

const read = (rel: string) =>
  readFileSync(path.join(process.cwd(), rel), "utf8");

test("ảnh thẻ hub không phóng cỡ khi hover", () => {
  const cardImage = read("src/components/micro-world/card-image.tsx");
  assert.doesNotMatch(cardImage, /group-hover:scale/);
  assert.doesNotMatch(cardImage, /transition-transform/);
});

test("rail khám phá tiếp không phóng cỡ khi hover", () => {
  const rail = read("src/components/micro-world/continue-rail.tsx");
  assert.doesNotMatch(rail, /group-hover:scale/);
});

test("lớp 3D thẻ hub chỉ mờ dần, không đổi cỡ", () => {
  const hubCard = read("src/components/micro-world/hub-card-3d.tsx");
  assert.match(hubCard, /transition-opacity duration-300/);
  assert.match(hubCard, /motion-reduce:transition-none/);
  assert.doesNotMatch(hubCard, /scale-/);
});
