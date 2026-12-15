import assert from "node:assert/strict";
import { test } from "node:test";

import { ELEMENTS } from "./elements";
import {
  boxRect,
  cellRect,
  centerOnPoint,
  clampTransform,
  familyBox,
  familyElements,
  fitScale,
  frameBox,
  initialTransform,
  mapContentSize,
  minimapViewportRect,
  panToReveal,
  rowTop,
  visibleColumnRange,
  MAP_MAX_ZOOM,
  MAP_MIN_TOUCH_CELL_PX,
  MAP_TILE_PX,
} from "./map";

const VIEW = { width: 700, height: 500 };

test("họ kiềm: nhóm 1 nhưng trừ H, đủ 6 nguyên tố Li→Fr", () => {
  const members = familyElements("alkali");
  assert.equal(members.length, 6);
  assert.ok(!members.some((e) => e.number === 1), "H không thuộc họ kiềm");
  assert.deepEqual(
    members.map((e) => e.symbol),
    ["Li", "Na", "K", "Rb", "Cs", "Fr"],
  );
});

test("họ kiềm thổ / halogen / khí hiếm theo đúng cột nhóm", () => {
  assert.equal(familyElements("alkaline-earth").length, 6);
  assert.deepEqual(
    familyElements("halogen").map((e) => e.symbol),
    ["F", "Cl", "Br", "I", "At", "Ts"],
  );
  const noble = familyElements("noble");
  assert.equal(noble.length, 7);
  assert.ok(noble.some((e) => e.symbol === "He"));
});

test("họ chuyển tiếp: nhóm 3–12 bảng chính, không lọt dãy f", () => {
  const members = familyElements("transition");
  assert.equal(members.length, 38);
  assert.ok(members.every((e) => e.ypos <= 7));
  assert.ok(!members.some((e) => e.category === "lanthanide"));
  assert.ok(!members.some((e) => e.category === "actinide"));
  assert.deepEqual(familyBox("transition"), {
    minCol: 3,
    maxCol: 12,
    minRow: 4,
    maxRow: 7,
  });
});

test("họ lanthanide/actinide: đúng khoảng số hiệu và hàng f", () => {
  const lan = familyElements("lanthanide");
  const act = familyElements("actinide");
  assert.equal(lan.length, 15);
  assert.equal(act.length, 15);
  assert.ok(lan.every((e) => e.number >= 57 && e.number <= 71));
  assert.ok(act.every((e) => e.number >= 89 && e.number <= 103));
  assert.deepEqual(familyBox("lanthanide"), {
    minCol: 3,
    maxCol: 17,
    minRow: 9,
    maxRow: 9,
  });
  assert.deepEqual(familyBox("actinide"), {
    minCol: 3,
    maxCol: 17,
    minRow: 10,
    maxRow: 10,
  });
});

test("hộp họ kiềm là cột 1 hàng 2–7, khí hiếm là cột 18", () => {
  assert.deepEqual(familyBox("alkali"), {
    minCol: 1,
    maxCol: 1,
    minRow: 2,
    maxRow: 7,
  });
  const noble = familyBox("noble");
  assert.equal(noble?.minCol, 18);
  assert.equal(noble?.maxCol, 18);
});

test("kích thước nội dung và hình học ô khớp lưới 18×10", () => {
  const size = mapContentSize();
  assert.equal(size.width, 18 * 56 + 17 * 4); // 1076
  // 9 hàng ô 56px + hàng khe 10px + 9 khe 4px = 550
  assert.equal(size.height, 550);
  assert.deepEqual(cellRect(1, 1), { x: 0, y: 0, width: 56, height: 56 });
  // Hàng 9 nằm sau 7 hàng chính + hàng khe: 7*56 + 7*4 + 10 + 4 = 434
  assert.equal(rowTop(9), 434);
  assert.equal(cellRect(3, 9).y, 434);
  const lanRect = boxRect({ minCol: 3, maxCol: 17, minRow: 9, maxRow: 9 });
  assert.equal(lanRect.x, 2 * 60);
  assert.equal(lanRect.width, 15 * 56 + 14 * 4);
  assert.equal(lanRect.height, 56);
  assert.equal(ELEMENTS.length, 118);
});

test("clampTransform: scale không dưới mức vừa khít, không quá ×2.5", () => {
  const fit = fitScale(VIEW);
  const under = clampTransform({ scale: fit / 4, tx: 0, ty: 0 }, VIEW);
  assert.equal(under.scale, fit);
  const over = clampTransform({ scale: fit * 99, tx: 0, ty: 0 }, VIEW);
  assert.ok(Math.abs(over.scale - fit * MAP_MAX_ZOOM) < 1e-9);
});

test("clampTransform: nội dung lớn hơn khung thì trượt trong [view−scaled, 0]", () => {
  const fit = fitScale(VIEW);
  const t = clampTransform({ scale: fit * 2, tx: 500, ty: -99999 }, VIEW);
  const content = mapContentSize();
  assert.equal(t.tx, 0);
  assert.equal(t.ty, VIEW.height - content.height * t.scale);
});

test("clampTransform: nội dung nhỏ hơn khung theo một trục thì căn giữa trục đó", () => {
  // Ở mức vừa khít chiều ngang, chiều cao nội dung (550 × fit ≈ 358) nhỏ
  // hơn khung 500 → ty phải là lề căn giữa, bất kể giá trị đưa vào.
  const t = initialTransform(VIEW);
  const content = mapContentSize();
  assert.equal(t.tx, 0);
  assert.ok(Math.abs(t.ty - (VIEW.height - content.height * t.scale) / 2) < 1e-9);
});

test("frameBox: hộp họ đóng khung nằm trọn trong viewport", () => {
  const box = familyBox("transition");
  assert.ok(box);
  const t = frameBox(box!, VIEW);
  const rect = boxRect(box!);
  const left = rect.x * t.scale + t.tx;
  const top = rect.y * t.scale + t.ty;
  const right = left + rect.width * t.scale;
  const bottom = top + rect.height * t.scale;
  assert.ok(left >= -1 && top >= -1, `left=${left} top=${top}`);
  assert.ok(right <= VIEW.width + 1 && bottom <= VIEW.height + 1);
  assert.ok(t.scale > fitScale(VIEW), "đóng khung một họ phải phóng to hơn mức toàn bảng");
});

test("centerOnPoint: điểm nội dung về giữa khung rồi bị kẹp trong biên", () => {
  const content = mapContentSize();
  const t = centerOnPoint({ x: content.width, y: content.height }, 1, VIEW);
  // Điểm ở góc xa nhất không thể về giữa vì sẽ hở biên trái/trên.
  assert.equal(t.tx, VIEW.width - content.width * t.scale);
  assert.equal(t.ty, VIEW.height - content.height * t.scale);
});

test("panToReveal: ô ngoài khung được kéo vào, ô đã thấy thì giữ nguyên", () => {
  const start = initialTransform(VIEW);
  const visible = cellRect(1, 1);
  assert.equal(panToReveal(start, VIEW, visible), start);
  // Ở mức vừa khít mọi ô đều đã thấy; phải phóng to mới có ô ngoài khung.
  const zoomed = centerOnPoint({ x: 30, y: 30 }, fitScale(VIEW) * 2, VIEW);
  const offRight = cellRect(18, 1);
  const moved = panToReveal(zoomed, VIEW, offRight);
  assert.notEqual(moved, zoomed);
  assert.ok(moved.tx < zoomed.tx);
  const right = (offRight.x + offRight.width) * moved.scale + moved.tx;
  // Ô 18 chạm biên phải của nội dung: kéo tối đa thì mép phải của ô
  // trùng mép phải khung — đã thấy trọn, lề 8px không thể có ở biên này.
  assert.ok(right <= VIEW.width + 1e-9, `right=${right}`);
});

test("minimapViewportRect: transform ban đầu neo trái, khung hẹp hơn toàn bảng (MOB-05)", () => {
  const t = initialTransform(VIEW);
  const r = minimapViewportRect(t, VIEW);
  assert.equal(r.leftPct, 0);
  assert.ok(r.widthPct < 100, "ô mở đầu ≥44px nên bảng tràn khung ở 700px");
  assert.ok(r.topPct >= 0 && r.topPct + r.heightPct <= 100 + 1e-9);
});

test("visibleColumnRange: mở đầu thấy từ nhóm 1, chưa hết 18 ở khung hẹp (MOB-05)", () => {
  const t = initialTransform(VIEW);
  const range = visibleColumnRange(t, VIEW);
  assert.equal(range.from, 1);
  assert.ok(range.to < 18, `to=${range.to}`);
  const zoomed = centerOnPoint({ x: 30, y: 30 }, fitScale(VIEW) * 2, VIEW);
  const zoomedRange = visibleColumnRange(zoomed, VIEW);
  assert.equal(zoomedRange.from, 1);
  assert.ok(zoomedRange.to < 18, `to=${zoomedRange.to}`);
});

test("initialTransform: ô mở đầu không dưới sàn chạm 44px ở 640–1023 (MOB-05)", () => {
  for (const width of [600, 704, 844, 960]) {
    const t = initialTransform({ width, height: 500 });
    assert.ok(
      MAP_TILE_PX * t.scale >= MAP_MIN_TOUCH_CELL_PX - 1e-9,
      `width=${width} cell=${MAP_TILE_PX * t.scale}`,
    );
  }
  // Khung đủ rộng thì vẫn vừa khít toàn bảng như cũ.
  const wide = initialTransform({ width: 1184, height: 600 });
  assert.ok(Math.abs(wide.scale - fitScale({ width: 1184, height: 600 })) < 1e-9);
});
