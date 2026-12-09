import { test } from "node:test";
import assert from "node:assert/strict";

import {
  SCALE_CHAIN,
  scaleNeighbors,
  scaleStationIndex,
} from "./scale-chain";

test("chuỗi: tám trạm, id và href không trùng, trạm nào cũng có đích thật", () => {
  assert.equal(SCALE_CHAIN.length, 8);
  assert.equal(new Set(SCALE_CHAIN.map((s) => s.id)).size, 8);
  assert.equal(new Set(SCALE_CHAIN.map((s) => s.href)).size, 8);
  for (const station of SCALE_CHAIN) {
    assert.ok(station.href.startsWith("/"), station.id);
    assert.ok(station.icon.length > 0, station.id);
    assert.ok(station.accent.startsWith("#"), station.id);
  }
  // Thứ tự là câu chuyện của chuỗi (nhỏ → lớn) — ghim lại để một lần
  // sắp xếp vô ý không lặng lẽ đảo ngược hành trình.
  assert.deepEqual(
    SCALE_CHAIN.map((s) => s.id),
    ["atom", "dna", "cell", "human", "earth", "solar", "milkyway", "universe"],
  );
});

test("index: trạm có thật cho vị trí đúng, trạm lạ cho -1", () => {
  assert.equal(scaleStationIndex("atom"), 0);
  assert.equal(scaleStationIndex("cell"), 2);
  assert.equal(scaleStationIndex("universe"), 7);
  assert.equal(scaleStationIndex("gene"), -1);
  assert.equal(scaleStationIndex(""), -1);
});

test("trước/sau: đầu chuỗi chỉ có trạm sau, cuối chuỗi chỉ có trạm trước", () => {
  const first = scaleNeighbors("atom");
  assert.ok(first);
  assert.equal(first.previous, null);
  assert.equal(first.next?.id, "dna");
  assert.equal(first.position, 1);
  assert.equal(first.total, 8);

  const last = scaleNeighbors("universe");
  assert.ok(last);
  assert.equal(last.previous?.id, "milkyway");
  assert.equal(last.next, null);
  assert.equal(last.position, 8);
});

test("trước/sau: trạm giữa có đủ hai phía, đúng thứ tự chuỗi", () => {
  const cell = scaleNeighbors("cell");
  assert.ok(cell);
  assert.equal(cell.current.id, "cell");
  assert.equal(cell.previous?.id, "dna");
  assert.equal(cell.next?.id, "human");
  assert.equal(cell.position, 3);

  const earth = scaleNeighbors("earth");
  assert.ok(earth);
  assert.equal(earth.previous?.id, "human");
  assert.equal(earth.next?.id, "solar");
});

test("trước/sau: id không thuộc chuỗi trả null thay vì bịa vị trí", () => {
  assert.equal(scaleNeighbors("gene"), null);
  assert.equal(scaleNeighbors("night-sky"), null);
  assert.equal(scaleNeighbors(""), null);
});
