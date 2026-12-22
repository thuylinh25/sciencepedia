import assert from "node:assert/strict";
import test from "node:test";

import { scenarioTempAt, tempVsPreIndustrial } from "./index";
import { tintFor } from "./tint";

function colorDistance(
  a: [number, number, number],
  b: [number, number, number],
): number {
  return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
}

test("nhuộm nhiệt khác nhau nhìn thấy được ở 1880, 1960, 2025, 2100", () => {
  const years = [1880, 1960, 2025].map((y) => tempVsPreIndustrial(y));
  const y2100 = scenarioTempAt("ssp585", 2100);
  assert.ok(years.every((v) => v !== null) && y2100 !== null);
  const tints = [...years, y2100].map((v) => tintFor(v as number));

  // Độ mờ tăng đơn điệu theo độ ấm và đủ mạnh ở 2025/2100.
  for (let i = 1; i < tints.length; i++) {
    assert.ok(tints[i].opacity > tints[i - 1].opacity);
  }
  assert.ok(tints[2].opacity >= 0.35, "2025 phải nhuộm rõ");
  assert.ok(tints[3].opacity >= 0.5, "2100 kịch bản cao phải nhuộm đậm");

  // Màu hai mốc kề nhau cách nhau đủ xa để mắt phân biệt trên đĩa.
  for (let i = 1; i < tints.length; i++) {
    assert.ok(
      colorDistance(tints[i].rgb, tints[i - 1].rgb) >= 0.18,
      `mốc ${i} quá giống mốc trước`,
    );
  }
});
