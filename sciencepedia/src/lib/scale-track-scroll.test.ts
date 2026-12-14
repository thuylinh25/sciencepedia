import assert from "node:assert/strict";
import { test } from "node:test";

import {
  activeScaleStationIndex,
  scaleStationSnapTarget,
  scaleTrackMaxScroll,
} from "./scale-track-scroll";

/**
 * Hình học thật của rãnh mobile: 8 ô trạm 84px = 672px nội dung, khung
 * rãnh ~318px ở điện thoại 390px (thẻ trừ lề trang + đệm thẻ). Quãng
 * cuộn thật = 354px. Bản cũ đệm thêm ~117px mỗi đầu để căn giữa trạm
 * đầu/cuối — chính khoảng đệm đó là vùng trống chết trong ảnh chụp
 * điện thoại thật 2026-12-12.
 */
const CLIENT = 318;
const SCROLL = 672;
const STATIONS = 8;
const ITEM = 84;

test("quãng cuộn tối đa không âm", () => {
  assert.equal(scaleTrackMaxScroll(CLIENT, SCROLL), 354);
  assert.equal(scaleTrackMaxScroll(700, SCROLL), 0);
});

test("điểm snap chia đều quãng cuộn thật, hai đầu sát mép", () => {
  const targets = Array.from({ length: STATIONS }, (_, i) =>
    scaleStationSnapTarget(i, STATIONS, CLIENT, SCROLL),
  );
  // Trạm đầu ở 0 (sát mép trái), trạm cuối ở đúng quãng cuộn tối đa
  // (mép phải của nó trùng mép phải rãnh: 7×84 + 84 − 354 = 318).
  assert.equal(targets[0], 0);
  assert.equal(targets[STATIONS - 1], 354);
  assert.equal((STATIONS - 1) * ITEM + ITEM - targets[STATIONS - 1], CLIENT);
  // Chia đều và tăng dần: mỗi cú vuốt một trạm, không trạm nào bị bỏ qua.
  for (let i = 1; i < STATIONS; i++) {
    assert.ok(targets[i] > targets[i - 1]);
    assert.ok(Math.abs(targets[i] - targets[i - 1] - 354 / 7) < 1e-9);
  }
});

test("trạm active đi đủ 1→8 theo điểm snap, hai đầu đúng trạm đầu/cuối", () => {
  for (let i = 0; i < STATIONS; i++) {
    const target = scaleStationSnapTarget(i, STATIONS, CLIENT, SCROLL);
    assert.equal(
      activeScaleStationIndex(target, CLIENT, SCROLL, STATIONS),
      i,
      `điểm snap của trạm ${i + 1} phải kích hoạt chính nó`,
    );
  }
  assert.equal(activeScaleStationIndex(0, CLIENT, SCROLL, STATIONS), 0);
  assert.equal(activeScaleStationIndex(354, CLIENT, SCROLL, STATIONS), 7);
  // Cuộn quá hai đầu (overscroll) vẫn kẹp trong chuỗi.
  assert.equal(activeScaleStationIndex(-40, CLIENT, SCROLL, STATIONS), 0);
  assert.equal(activeScaleStationIndex(999, CLIENT, SCROLL, STATIONS), 7);
});

test("rãnh vừa khung (không cuộn được) thì trạm đầu active", () => {
  assert.equal(activeScaleStationIndex(0, 700, SCROLL, STATIONS), 0);
  assert.equal(scaleStationSnapTarget(7, STATIONS, 700, SCROLL), 0);
});
