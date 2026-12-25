import { test } from "node:test";
import assert from "node:assert/strict";

import { formatDate } from "./utils";

/**
 * Máy dựng chạy UTC, máy lập trình chạy giờ Việt Nam: không ghim múi giờ thì
 * lỗi chỉ hiện trên bản live. Test ép TZ để hai nơi cho cùng kết quả.
 */
for (const zone of ["UTC", "Asia/Ho_Chi_Minh", "America/New_York"]) {
  test(`formatDate theo ngày Việt Nam khi máy chạy ${zone}`, () => {
    const previous = process.env.TZ;
    process.env.TZ = zone;
    try {
      // 18:42 UTC ngày 29 là 01:42 ngày 30 ở Việt Nam.
      assert.match(formatDate("2026-08-29T18:42:28Z", "vi"), /^30\D/);
      assert.equal(formatDate("2026-08-29T18:42:28Z", "en"), "Aug 30, 2026");
      // Hai phía của nửa đêm Việt Nam (17:00 UTC).
      assert.equal(formatDate("2026-08-29T16:59:59Z", "en"), "Aug 29, 2026");
      assert.equal(formatDate("2026-08-29T17:00:00Z", "en"), "Aug 30, 2026");
    } finally {
      if (previous === undefined) delete process.env.TZ;
      else process.env.TZ = previous;
    }
  });
}
