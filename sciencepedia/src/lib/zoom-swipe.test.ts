import assert from "node:assert/strict";
import { test } from "node:test";

import {
  classifyOneFingerFlick,
  classifyZoomSwipe,
  type ZoomSwipeSample,
} from "./zoom-swipe";

/** Mẫu nền của một cú vuốt lên hợp lệ; mỗi test ghi đè phần cần kiểm. */
function sample(overrides: Partial<ZoomSwipeSample> = {}): ZoomSwipeSample {
  return {
    deltaY: -80,
    deltaX: 6,
    startDistance: 110,
    distance: 112,
    durationMs: 220,
    ...overrides,
  };
}

test("vuốt hai ngón lên dứt khoát là Thu vào", () => {
  assert.equal(classifyZoomSwipe(sample()), "in");
});

test("vuốt hai ngón xuống dứt khoát là Lùi ra", () => {
  assert.equal(classifyZoomSwipe(sample({ deltaY: 90 })), "out");
});

test("chưa đủ 48px thì chưa tính là vuốt", () => {
  assert.equal(classifyZoomSwipe(sample({ deltaY: -47 })), null);
  assert.equal(classifyZoomSwipe(sample({ deltaY: 30 })), null);
  // Đúng ngưỡng thì tính.
  assert.equal(classifyZoomSwipe(sample({ deltaY: -48 })), "in");
});

test("chụm/xòe hai ngón không phải vuốt, dù trọng tâm có trôi", () => {
  // Một ngón cố định, một ngón kéo xuống: khoảng cách đổi 90px, trọng tâm
  // trôi 45px — và khi ngón kéo đi xa hơn nữa, trọng tâm qua cả ngưỡng
  // 48px nhưng thay đổi khoảng cách vẫn chặn.
  assert.equal(
    classifyZoomSwipe(sample({ deltaY: 60, distance: 110 + 90 })),
    null,
  );
  assert.equal(
    classifyZoomSwipe(sample({ deltaY: -70, distance: 110 - 60 })),
    null,
  );
});

test("ngón đặt xa nhau: ngưỡng chụm nới theo 20% khoảng cách đầu", () => {
  // Hai ngón cách 300px, trượt song song lệch khoảng cách 40px (> 24px
  // tuyệt đối nhưng < 60px = 20%) vẫn là vuốt.
  assert.equal(
    classifyZoomSwipe(
      sample({ startDistance: 300, distance: 340 }),
    ),
    "in",
  );
  // Lệch 70px > 60px thì là chụm.
  assert.equal(
    classifyZoomSwipe(
      sample({ startDistance: 300, distance: 370 }),
    ),
    null,
  );
});

test("kéo hai ngón chậm là pan, không phải vuốt", () => {
  assert.equal(classifyZoomSwipe(sample({ durationMs: 601 })), null);
  assert.equal(classifyZoomSwipe(sample({ durationMs: 2000 })), null);
  // Đúng giới hạn thì vẫn tính.
  assert.equal(classifyZoomSwipe(sample({ durationMs: 600 })), "in");
});

test("vuốt chéo có thành phần ngang lấn át thì bỏ qua", () => {
  assert.equal(
    classifyZoomSwipe(sample({ deltaY: -60, deltaX: 90 })),
    null,
  );
  // Ngang nhỏ hơn dọc thì vẫn là vuốt dọc.
  assert.equal(
    classifyZoomSwipe(sample({ deltaY: -90, deltaX: 40 })),
    "in",
  );
});

test("hất ngang một ngón: trái là Thu vào, phải là Lùi ra (MOB-12)", () => {
  assert.equal(
    classifyOneFingerFlick({ deltaX: -90, deltaY: 8, durationMs: 180 }),
    "in",
  );
  assert.equal(
    classifyOneFingerFlick({ deltaX: 90, deltaY: -8, durationMs: 180 }),
    "out",
  );
});

test("kéo ngang chậm là xoay cảnh, không đổi cấp", () => {
  assert.equal(
    classifyOneFingerFlick({ deltaX: -140, deltaY: 4, durationMs: 700 }),
    null,
  );
  // Đúng giới hạn thời gian + đúng ngưỡng xa thì vẫn tính.
  assert.equal(
    classifyOneFingerFlick({ deltaX: -72, deltaY: 0, durationMs: 320 }),
    "in",
  );
});

test("hất ngắn hoặc chéo không đổi cấp", () => {
  assert.equal(
    classifyOneFingerFlick({ deltaX: -60, deltaY: 2, durationMs: 150 }),
    null,
  );
  assert.equal(
    classifyOneFingerFlick({ deltaX: -90, deltaY: 60, durationMs: 180 }),
    null,
  );
});
