import { test } from "node:test";
import assert from "node:assert/strict";

import { detailDpr, isLowPowerDevice, stageDpr } from "./use-low-power";

/**
 * TOOL-05: ngưỡng lowPower phải BẢO THỦ — máy mạnh không được bị làm
 * mờ. Các ca dưới đây khoá đúng cam kết đó: flagship cảm ứng (6–8
 * nhân, RAM lớn/không báo) giữ nguyên chất lượng; chỉ máy có bằng
 * chứng yếu (≤4 nhân hoặc ≤4 GB) mới hạ.
 */

test("máy cảm ứng mạnh không bị hạ chất lượng", () => {
  // iPhone/iPad: 6 nhân, Safari không báo deviceMemory.
  assert.equal(
    isLowPowerDevice({ coarsePointer: true, hardwareConcurrency: 6 }),
    false,
  );
  // Android flagship/tầm trung cao: 8 nhân, RAM báo 8.
  assert.equal(
    isLowPowerDevice({
      coarsePointer: true,
      hardwareConcurrency: 8,
      deviceMemory: 8,
    }),
    false,
  );
  // Trình duyệt giấu cả hai tín hiệu: không bằng chứng yếu → không hạ.
  assert.equal(isLowPowerDevice({ coarsePointer: true }), false);
});

test("máy cảm ứng yếu được hạ", () => {
  assert.equal(
    isLowPowerDevice({ coarsePointer: true, hardwareConcurrency: 4 }),
    true,
  );
  assert.equal(
    isLowPowerDevice({
      coarsePointer: true,
      hardwareConcurrency: 8,
      deviceMemory: 4,
    }),
    true,
  );
  assert.equal(
    isLowPowerDevice({
      coarsePointer: true,
      hardwareConcurrency: 8,
      deviceMemory: 2,
    }),
    true,
  );
});

test("desktop không bao giờ lowPower, kể cả ít nhân", () => {
  assert.equal(
    isLowPowerDevice({
      coarsePointer: false,
      hardwareConcurrency: 2,
      deviceMemory: 2,
    }),
    false,
  );
});

test("trần DPR dùng chung: thường 1,75 — yếu 1,25", () => {
  assert.deepEqual(stageDpr(false), [1, 1.75]);
  assert.deepEqual(stageDpr(true), [1, 1.25]);
});

test("trần DPR trang chi tiết mô hình: thường 2 — yếu 1,25", () => {
  assert.deepEqual(detailDpr(false), [1, 2]);
  assert.deepEqual(detailDpr(true), [1, 1.25]);
});
