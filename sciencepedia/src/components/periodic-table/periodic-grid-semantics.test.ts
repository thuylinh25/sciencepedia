import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { test } from "node:test";

/**
 * A11Y-04 (audit UX 2026-12-15): lưới bảng tuần hoàn (cả lưới fluid
 * xl lẫn chế độ bản đồ sm→xl) phải là grid đúng pattern — gridcell
 * có row/colindex, một điểm dừng Tab (roving tabindex), nhãn lưới
 * song ngữ, không role="application" nuốt phím trình đọc màn hình.
 * Hành vi phím theo hình học được test ở `grid-nav.test.ts`.
 */

const read = (rel: string) =>
  readFileSync(path.join(process.cwd(), rel), "utf8");

const grid = read("src/components/periodic-table/periodic-grid.tsx");
const map = read("src/components/periodic-table/periodic-map.tsx");
const tile = read("src/components/periodic-table/periodic-tile.tsx");
const roving = read("src/components/periodic-table/use-roving-grid.ts");

test("cả hai chế độ lưới: role=grid, nhãn song ngữ, row/colcount", () => {
  for (const source of [grid, map]) {
    assert.match(source, /role="grid"/);
    assert.match(source, /aria-label=\{t\("gridLabel"\)\}/);
    assert.match(source, /aria-rowcount=\{10\}/);
    assert.match(source, /aria-colcount=\{18\}/);
    assert.doesNotMatch(source, /aria-label="Periodic table"/);
  }
});

test("một điểm dừng Tab: roving tabindex ở cả hai chế độ", () => {
  for (const source of [grid, map]) {
    assert.match(source, /useRovingGrid\(selectedNumber\)/);
    assert.match(
      source,
      /tabIndex=\{e\.number === roving\.activeNumber \? 0 : -1\}/,
    );
  }
  assert.match(roving, /nextElementNumber\(num, ev\.key/);
});

test("ô là gridcell có row/colindex và aria-selected, không aria-pressed", () => {
  assert.match(tile, /role="gridcell"/);
  assert.match(tile, /aria-rowindex=\{element\.ypos\}/);
  assert.match(tile, /aria-colindex=\{element\.xpos\}/);
  assert.match(tile, /aria-selected=\{selected\}/);
  assert.doesNotMatch(tile, /aria-pressed=/);
  // Trạng thái khay so sánh (chấm trắng) phải nghe được.
  assert.match(tile, /detail\.inCompare/);
});

test("chế độ bản đồ không còn role=application", () => {
  assert.doesNotMatch(map, /role="application"/);
  assert.match(map, /role="group"/);
});
