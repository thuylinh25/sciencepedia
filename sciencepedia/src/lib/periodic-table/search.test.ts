import assert from "node:assert/strict";
import { test } from "node:test";

import { searchElements } from "./search";

const symbols = (q: string) => searchElements(q).map((e) => e.symbol);

test("he → He đầu tiên, không kéo Rutheni/Rheni/Rutherfordi", () => {
  assert.equal(symbols("he")[0], "He");
  assert.ok(!symbols("he").includes("Ru"));
  assert.ok(!symbols("he").includes("Re"));
  assert.ok(!symbols("he").includes("Rf"));
  assert.ok(!symbols("he").includes("H"));
});

test("fe → Fe", () => {
  assert.equal(symbols("fe")[0], "Fe");
});

test("sat/sắt (không dấu) → Sắt/Fe", () => {
  assert.ok(symbols("sat").includes("Fe"));
  assert.ok(symbols("sắt").includes("Fe"));
});

test("oxi → O", () => {
  assert.equal(symbols("oxi")[0], "O");
});

test("số hiệu khớp đúng", () => {
  assert.deepEqual(symbols("26"), ["Fe"]);
});

test("truy vấn rỗng → không kết quả", () => {
  assert.deepEqual(searchElements("  "), []);
});
