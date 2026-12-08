import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import {
  CONSTELLATION_ID_BY_ABBR,
  parseBoundariesJson,
  precessEquatorial,
} from "./boundaries";
import { SKY_CATALOG } from "./catalog";

test("dữ liệu lạ bị bỏ qua từng dòng, không làm hỏng cả danh sách", () => {
  assert.deepEqual(parseBoundariesJson(null), []);
  assert.deepEqual(parseBoundariesJson({}), []);
  assert.deepEqual(parseBoundariesJson({ boundaries: "nope" }), []);
  const parsed = parseBoundariesJson({
    boundaries: [
      ["Cap", 300, -20, 310, -20, 310, -10], // hợp lệ
      ["Xxx", 0, 0, 1, 0, 1, 1], // viết tắt lạ → bỏ
      ["Sgr", 260, -30, "sai", -30, 270, -20], // số hỏng → bỏ
      ["Ser1", 230, 10, 240, 10, 240, 20],
      ["Ser2", 270, 0, 280, 0, 280, 10],
    ],
  });
  assert.deepEqual(
    parsed.map((p) => p.id),
    ["const-capricornus", "const-serpens", "const-serpens"],
  );
  assert.equal(parsed[0].verticesRaDec.length, 3);
});

test("tiến động B1875 → J2000 khớp số tham chiếu và khép vòng", () => {
  // Số tham chiếu tính độc lập bằng cùng công thức IAU 1976 (Meeus,
  // Astronomical Algorithms) ngoài mã nguồn này; dung sai 0,01° rộng
  // hơn sai số công thức (~giây cung) rất nhiều nhưng vẫn nhỏ hơn độ
  // lệch kỷ nguyên ~1,4° tới hai bậc.
  const cases: [number, number, number, number][] = [
    [283, 18.5, 284.3736, 18.6647], // đỉnh đầu của Thiên Tiễn trong tệp
    [0, 0, 1.601, 0.696],
    [294.75, 18.9, 296.1339, 19.199], // tâm Thiên Tiễn
  ];
  for (const [ra, dec, wantRa, wantDec] of cases) {
    const got = precessEquatorial(ra, dec, 1875, 2000);
    assert.ok(Math.abs(got.raDeg - wantRa) < 0.01, `RA ${ra}: ${got.raDeg}`);
    assert.ok(Math.abs(got.decDeg - wantDec) < 0.01, `Dec ${dec}: ${got.decDeg}`);
    // Đảo ngược phải quay về điểm xuất phát.
    const back = precessEquatorial(got.raDeg, got.decDeg, 2000, 1875);
    assert.ok(Math.abs(back.raDeg - ra) < 0.001);
    assert.ok(Math.abs(back.decDeg - dec) < 0.001);
  }
  // Xích kinh luôn chuẩn hoá về [0, 360): điểm sát 360° vắt qua 0°.
  const wrapped = precessEquatorial(359.9, 10, 1875, 2000);
  assert.ok(wrapped.raDeg >= 0 && wrapped.raDeg < 360);
  assert.ok(Math.abs(wrapped.raDeg - 1.5025) < 0.01);
});

test("đa giác sau phân tích đã ở J2000 (đỉnh Thiên Tiễn đã tiến động)", () => {
  const raw = JSON.parse(
    readFileSync("public/night-sky/boundaries.json", "utf8"),
  ) as { boundaries: [string, ...number[]][] };
  const sgeRow = raw.boundaries.find((r) => r[0] === "Sge")!;
  // Đỉnh đầu trong tệp (B1875) là (283, 18.5); sau phân tích nó phải
  // là giá trị J2000 tương ứng — bằng chứng parse có tiến động thật.
  assert.equal(sgeRow[1], 283);
  assert.equal(sgeRow[2], 18.5);
  const sge = parseBoundariesJson(raw).find((p) => p.id === "const-sagitta")!;
  assert.ok(Math.abs(sge.verticesRaDec[0].raDeg - 284.3736) < 0.01);
  assert.ok(Math.abs(sge.verticesRaDec[0].decDeg - 18.6647) < 0.01);
});

test("bảng viết tắt khớp tuyệt đối với tệp ranh giới thật và danh mục trang", () => {
  const raw = JSON.parse(
    readFileSync("public/night-sky/boundaries.json", "utf8"),
  ) as { boundaries: [string, ...number[]][] };
  // Mọi dòng trong tệp đều phân tích được (không viết tắt nào thiếu ánh xạ).
  const parsed = parseBoundariesJson(raw);
  assert.equal(parsed.length, raw.boundaries.length);
  // Mọi chòm sao của trang đều có ít nhất một vùng, và không vùng nào
  // trỏ vào id không tồn tại.
  const catalogIds = new Set(
    SKY_CATALOG.filter((e) => e.type === "constellation").map((e) => e.id),
  );
  const covered = new Set(parsed.map((p) => p.id));
  assert.deepEqual(covered, catalogIds);
  assert.equal(Object.keys(CONSTELLATION_ID_BY_ABBR).length, raw.boundaries.length);
});
