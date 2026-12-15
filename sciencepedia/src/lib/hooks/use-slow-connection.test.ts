import { test } from "node:test";
import assert from "node:assert/strict";

import { isSlowConnection } from "./use-slow-connection";

/**
 * PERF-08: ngưỡng kết nối chậm phải BẢO THỦ — chỉ hoãn tải nặng khi
 * người dùng bật Save-Data hoặc mạng hiệu dụng thật sự ≤3G. Báo
 * nhầm 4G/không rõ thành chậm là thêm một cú bấm thừa cho đa số
 * người đọc Atlas.
 */

test("Save-Data bật là chậm bất kể effectiveType", () => {
  assert.equal(isSlowConnection({ saveData: true }), true);
  assert.equal(isSlowConnection({ saveData: true, effectiveType: "4g" }), true);
});

test("mạng hiệu dụng slow-2g/2g/3g là chậm", () => {
  for (const effectiveType of ["slow-2g", "2g", "3g"]) {
    assert.equal(isSlowConnection({ effectiveType }), true, effectiveType);
  }
});

test("4g và tín hiệu vắng mặt không bị coi là chậm", () => {
  assert.equal(isSlowConnection({ effectiveType: "4g" }), false);
  assert.equal(isSlowConnection({ saveData: false, effectiveType: "4g" }), false);
  // Safari/Firefox không có Network Information API.
  assert.equal(isSlowConnection({}), false);
});
