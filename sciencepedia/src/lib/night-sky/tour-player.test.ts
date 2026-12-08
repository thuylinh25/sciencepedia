import { test } from "node:test";
import assert from "node:assert/strict";

import type { TourStop } from "./tour";
import {
  dwellMsForStop,
  remainingMs,
  startPlayback,
  stepPlayback,
  stopFraction,
  tourApproxMinutes,
  tourDwells,
  type TourPlayback,
} from "./tour-player";

/**
 * Kiểm thử máy phát tour bằng bảng thời lượng TỰ DỰNG: chốt các
 * chuyển đổi tự lướt / tạm dừng / chạy tiếp / kết thúc và cách tính
 * thời lượng theo độ dài fact — không cần đồng hồ thật.
 */

const DWELLS = [9_000, 12_000, 11_000, 13_000];
const playing = (index = 0, elapsedMs = 0): TourPlayback => ({
  index,
  phase: "playing",
  elapsedMs,
});

test("player: tick trong một điểm chỉ cộng thời gian đã ngắm", () => {
  const next = stepPlayback(playing(), { type: "tick", dtMs: 4_000 }, DWELLS);
  assert.deepEqual(next, { index: 0, phase: "playing", elapsedMs: 4_000 });
});

test("player: tick qua mốc thì sang điểm kế, phần dư mang theo", () => {
  const next = stepPlayback(
    playing(0, 8_500),
    { type: "tick", dtMs: 1_000 },
    DWELLS,
  );
  assert.deepEqual(next, { index: 1, phase: "playing", elapsedMs: 500 });
});

test("player: tick lớn nhảy qua nhiều điểm một lúc", () => {
  const next = stepPlayback(playing(), { type: "tick", dtMs: 21_500 }, DWELLS);
  assert.deepEqual(next, { index: 2, phase: "playing", elapsedMs: 500 });
});

test("player: hết điểm cuối thì sang trạng thái hoàn thành, thanh đầy", () => {
  const done = stepPlayback(
    playing(3, 12_000),
    { type: "tick", dtMs: 2_000 },
    DWELLS,
  );
  assert.deepEqual(done, { index: 3, phase: "done", elapsedMs: 13_000 });
  assert.equal(stopFraction(done, DWELLS), 1);
  assert.equal(remainingMs(done, DWELLS), 0);
});

test("player: đang dừng thì tick không làm gì cả", () => {
  const paused: TourPlayback = { index: 1, phase: "paused", elapsedMs: 3_000 };
  assert.equal(stepPlayback(paused, { type: "tick", dtMs: 5_000 }, DWELLS), paused);
});

test("player: grab (chạm khung trời) dừng tự phát, resume mới chạy tiếp", () => {
  const grabbed = stepPlayback(playing(1), { type: "grab" }, DWELLS);
  assert.equal(grabbed.phase, "paused");
  const resumed = stepPlayback(grabbed, { type: "resume" }, DWELLS);
  assert.equal(resumed.phase, "playing");
  assert.equal(resumed.index, 1);
});

test("player: pause/resume giữ nguyên điểm và thời gian đã ngắm", () => {
  const paused = stepPlayback(playing(2, 4_000), { type: "pause" }, DWELLS);
  assert.deepEqual(paused, { index: 2, phase: "paused", elapsedMs: 4_000 });
  const resumed = stepPlayback(paused, { type: "resume" }, DWELLS);
  assert.deepEqual(resumed, { index: 2, phase: "playing", elapsedMs: 4_000 });
});

test("player: next/prev đặt lại đồng hồ điểm mới, giữ trạng thái phát", () => {
  const fwd = stepPlayback(playing(0, 7_000), { type: "next" }, DWELLS);
  assert.deepEqual(fwd, { index: 1, phase: "playing", elapsedMs: 0 });
  const paused: TourPlayback = { index: 2, phase: "paused", elapsedMs: 9_000 };
  const back = stepPlayback(paused, { type: "prev" }, DWELLS);
  assert.deepEqual(back, { index: 1, phase: "paused", elapsedMs: 0 });
});

test("player: next ở điểm cuối = hoàn thành; prev từ hoàn thành quay lại và dừng", () => {
  const done = stepPlayback(playing(3), { type: "next" }, DWELLS);
  assert.equal(done.phase, "done");
  const back = stepPlayback(done, { type: "prev" }, DWELLS);
  assert.deepEqual(back, { index: 2, phase: "paused", elapsedMs: 0 });
});

test("player: restart về điểm đầu, tự phát tuỳ lựa chọn giảm chuyển động", () => {
  const done: TourPlayback = { index: 3, phase: "done", elapsedMs: 13_000 };
  assert.deepEqual(stepPlayback(done, { type: "restart", auto: true }, DWELLS), {
    index: 0,
    phase: "playing",
    elapsedMs: 0,
  });
  assert.deepEqual(
    stepPlayback(done, { type: "restart", auto: false }, DWELLS),
    { index: 0, phase: "paused", elapsedMs: 0 },
  );
  assert.deepEqual(startPlayback(false), {
    index: 0,
    phase: "paused",
    elapsedMs: 0,
  });
});

test("player: thời lượng điểm thiên thể tỉ lệ độ dài fact, kẹp 10–16 giây", () => {
  const stop: TourStop = { kind: "object", body: "Venus" };
  assert.equal(dwellMsForStop({ kind: "intro" }, 500), 9_000);
  assert.equal(dwellMsForStop(stop, 0), 10_000);
  assert.equal(dwellMsForStop(stop, 70), 12_150);
  assert.equal(dwellMsForStop(stop, 400), 16_000);
});

test("player: phút hứa ở panel tính từ cùng bảng thời lượng", () => {
  const stops: TourStop[] = [
    { kind: "intro" },
    { kind: "object", body: "Moon" },
    { kind: "object", body: "Venus" },
    { kind: "object", body: "Saturn" },
  ];
  const dwells = tourDwells(stops, () => 70);
  assert.deepEqual(dwells, [9_000, 12_150, 12_150, 12_150]);
  // 9 + 3 × 12,15 ≈ 45 giây → panel hứa "khoảng 1 phút", không phải 3.
  assert.equal(tourApproxMinutes(stops, () => 70), 1);
  assert.equal(remainingMs(playing(1, 2_150), dwells), 34_300);
});
