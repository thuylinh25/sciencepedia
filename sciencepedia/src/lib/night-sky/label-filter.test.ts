import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import { PROMINENT_CONSTELLATION_LABELS } from "./label-filter";

test("danh sách giữ nhãn: không trùng, đủ 12 hoàng đạo, mọi viết tắt đều có trong dữ liệu nhãn của engine", () => {
  const labels = PROMINENT_CONSTELLATION_LABELS;
  assert.equal(new Set(labels).size, labels.length);

  const zodiac = [
    "Ari",
    "Tau",
    "Gem",
    "Cnc",
    "Leo",
    "Vir",
    "Lib",
    "Sco",
    "Sgr",
    "Cap",
    "Aqr",
    "Psc",
  ];
  for (const abbr of zodiac) {
    assert.ok(labels.includes(abbr), `thiếu hoàng đạo ${abbr}`);
  }

  // Đọc thẳng tệp dữ liệu engine dùng để vẽ nhãn: viết tắt nào không
  // khớp một dòng nào trong này thì bộ lọc sẽ lặng lẽ không tác dụng
  // với chòm đó — test này chặn đúng lỗi đó.
  const data = JSON.parse(
    readFileSync("public/night-sky/lines_latin.json", "utf8"),
  ) as { lines: [string, ...number[]][] };
  const engineAbbrs = new Set(data.lines.map((row) => row[0]));
  assert.equal(engineAbbrs.size, 88);
  for (const abbr of labels) {
    assert.ok(engineAbbrs.has(abbr), `${abbr} không có trong lines_latin.json`);
  }
});
