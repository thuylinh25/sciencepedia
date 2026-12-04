import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import {
  CONSTELLATION_ID_BY_ABBR,
  parseBoundariesJson,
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
