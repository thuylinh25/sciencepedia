import { test } from "node:test";
import assert from "node:assert/strict";

import { SKY_TARGETS } from "../sky-data";
import {
  DEEP_SKY_TARGET_BY_CATALOG_ID,
  centuryOrdinalEn,
  lightDepartureEra,
  lightDuration,
  lightSecondsFromKm,
  skyTargetForCatalogId,
} from "./story";

/**
 * Kiểm thử phần "câu chuyện" của thẻ thiên thể: ánh xạ Soi sâu phải
 * tường minh và luôn trỏ tới đích còn tồn tại; phép tính thời gian
 * ánh sáng chốt ở các mốc quen thuộc (Trăng ~1,3 giây, Mặt Trời
 * ~8,3 phút, Sao Thổ ~75 phút, Sao Hải Vương ~4,2 giờ).
 */

test("ánh xạ Soi sâu: Betelgeuse và 8 thiên thể sâu nối được, còn lại thì không", () => {
  assert.equal(skyTargetForCatalogId("star-betelgeuse"), "betelgeuse");
  // Các mục không có đích sâu thật thì không được có nút.
  assert.equal(skyTargetForCatalogId("star-sirius"), null);
  assert.equal(skyTargetForCatalogId("saturn"), null);
  assert.equal(skyTargetForCatalogId("moon"), null);
  assert.equal(skyTargetForCatalogId("const-orion"), null);
  assert.equal(skyTargetForCatalogId("không-tồn-tại"), null);
});

test("ánh xạ Soi sâu phủ đúng 8 thiên thể sâu đã duyệt, đích cùng slug", () => {
  const approved = ["m31", "m42", "m45", "m13", "m51", "m104", "m1", "m87"];
  for (const slug of approved) {
    assert.equal(skyTargetForCatalogId(`dso-${slug}`), slug);
  }
  // Toàn bảng: 1 sao (Betelgeuse) + 8 thiên thể sâu, không mục thứ mười
  // nào lọt vào — thêm đích mới phải là quyết định tường minh.
  assert.deepEqual(
    Object.keys(DEEP_SKY_TARGET_BY_CATALOG_ID).sort(),
    ["star-betelgeuse", ...approved.map((slug) => `dso-${slug}`)].sort(),
  );
});

test("mọi đích trong bảng ánh xạ đều còn tồn tại trong SKY_TARGETS", () => {
  for (const targetId of Object.values(DEEP_SKY_TARGET_BY_CATALOG_ID)) {
    assert.ok(
      SKY_TARGETS.some((target) => target.id === targetId),
      `đích ${targetId} không còn trong SKY_TARGETS`,
    );
  }
});

test("thời gian ánh sáng từ khoảng cách", () => {
  assert.equal(lightSecondsFromKm(299_792.458), 1);
  // Sao Thổ ở ~8,99 AU ≈ 1,345 tỉ km → khoảng 4.487 giây.
  const saturn = lightSecondsFromKm(1_345_000_000);
  assert.ok(Math.abs(saturn - 4487) < 5, `got ${saturn}`);
});

test("chọn đơn vị thời gian ánh sáng theo độ lớn", () => {
  // Trăng: ~384.400 km → ~1,28 giây → giữ một chữ số lẻ.
  assert.deepEqual(lightDuration(lightSecondsFromKm(384_400)), {
    value: 1.3,
    unit: "second",
  });
  // Mặt Trời: 1 AU → ~499 giây → 8,3 phút.
  assert.deepEqual(lightDuration(lightSecondsFromKm(149_597_870.7)), {
    value: 8.3,
    unit: "minute",
  });
  // Sao Thổ: ~4.487 giây → 75 phút (làm tròn nguyên từ 20 trở lên).
  assert.deepEqual(lightDuration(4487), { value: 75, unit: "minute" });
  // Sao Hải Vương: ~30 AU → ~4,16 giờ → 4,2 giờ.
  assert.deepEqual(lightDuration(lightSecondsFromKm(30 * 149_597_870.7)), {
    value: 4.2,
    unit: "hour",
  });
  // Số hỏng thì về 0 giây thay vì NaN lên giao diện.
  assert.deepEqual(lightDuration(Number.NaN), { value: 0, unit: "second" });
  assert.deepEqual(lightDuration(-5), { value: 0, unit: "second" });
});

const MID_2026 = new Date("2026-06-15T12:00:00Z");

test("khung thời đại cho dòng thời gian ánh sáng của sao", () => {
  // Betelgeuse 548 năm → khởi hành năm 1478 → thế kỷ 15.
  assert.deepEqual(lightDepartureEra(548, MID_2026), {
    year: 1478,
    century: 15,
  });
  // Hadar 361 năm → năm 1665 → thế kỷ 17.
  assert.deepEqual(lightDepartureEra(361, MID_2026), {
    year: 1665,
    century: 17,
  });
  // Alnilam 1.250 năm → năm 776 → thế kỷ 8.
  assert.deepEqual(lightDepartureEra(1250, MID_2026), {
    year: 776,
    century: 8,
  });
  // Sao gần (Sirius 8,6 năm; Arcturus 36,7 năm): quá gần để kể thời đại.
  assert.equal(lightDepartureEra(8.61, MID_2026), null);
  assert.equal(lightDepartureEra(36.7, MID_2026), null);
  // Deneb 2.029 năm: năm khởi hành trước Công nguyên → không kể thế kỷ.
  assert.equal(lightDepartureEra(2029, MID_2026), null);
});

test("thứ tự thế kỷ tiếng Anh", () => {
  assert.equal(centuryOrdinalEn(1), "1st");
  assert.equal(centuryOrdinalEn(2), "2nd");
  assert.equal(centuryOrdinalEn(3), "3rd");
  assert.equal(centuryOrdinalEn(4), "4th");
  assert.equal(centuryOrdinalEn(11), "11th");
  assert.equal(centuryOrdinalEn(12), "12th");
  assert.equal(centuryOrdinalEn(13), "13th");
  assert.equal(centuryOrdinalEn(15), "15th");
  assert.equal(centuryOrdinalEn(21), "21st");
  assert.equal(centuryOrdinalEn(22), "22nd");
  assert.equal(centuryOrdinalEn(23), "23rd");
});
