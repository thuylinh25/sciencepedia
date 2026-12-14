import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";

import { nextListboxIndex } from "./object-listbox";

/**
 * Audit P2-6: đường bàn phím chọn đối tượng ở solar/galaxy/universe/
 * reaction. Toán điều hướng khoá ở đây; việc bốn công cụ thật sự dùng
 * hook + nhãn listbox song ngữ khoá bằng quét mã nguồn bên dưới.
 */

test("mũi tên di chuyển và vòng ở hai đầu", () => {
  assert.equal(nextListboxIndex("ArrowDown", 0, 5), 1);
  assert.equal(nextListboxIndex("ArrowRight", 4, 5), 0);
  assert.equal(nextListboxIndex("ArrowUp", 0, 5), 4);
  assert.equal(nextListboxIndex("ArrowLeft", 2, 5), 1);
});

test("Home/End về đầu/cuối; phím khác không thuộc mẫu", () => {
  assert.equal(nextListboxIndex("Home", 3, 5), 0);
  assert.equal(nextListboxIndex("End", 0, 5), 4);
  assert.equal(nextListboxIndex("Enter", 0, 5), null);
  assert.equal(nextListboxIndex("a", 0, 5), null);
  assert.equal(nextListboxIndex("ArrowDown", 0, 0), null);
});

test("bốn công cụ dùng hook listbox chung", () => {
  const read = (rel: string) =>
    readFileSync(path.join(process.cwd(), rel), "utf8");

  for (const file of [
    "src/components/solar/solar-system.tsx",
    "src/components/galaxy/milky-way.tsx",
    "src/components/universe/universe.tsx",
    "src/components/reaction-lab/reaction-lab.tsx",
  ]) {
    const source = read(file);
    assert.ok(
      source.includes("useObjectListbox") ||
        source.includes("ObjectListboxPanel"),
      `${file} phải dùng useObjectListbox/ObjectListboxPanel`,
    );
    assert.ok(
      source.includes("objectListLabel"),
      `${file} phải có nhãn listbox song ngữ (objectListLabel)`,
    );
  }
});
