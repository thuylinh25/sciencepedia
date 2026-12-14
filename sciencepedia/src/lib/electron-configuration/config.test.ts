import { test } from "node:test";
import assert from "node:assert/strict";

import { ELEMENTS, ELEMENT_BY_SYMBOL } from "@/lib/periodic-table/elements";
import {
  AUFBAU_ORDER,
  SUBSHELL_BY_ID,
  elementConfigInfo,
  fillingSequence,
  hundBoxes,
  naiveAufbau,
  parseConfig,
  semanticForm,
} from "./config";

test("thứ tự Madelung: 19 phân lớp, sức chứa cộng đúng 118", () => {
  assert.deepEqual(
    AUFBAU_ORDER.map((s) => s.id),
    [
      "1s", "2s", "2p", "3s", "3p", "4s", "3d", "4p", "5s", "4d",
      "5p", "6s", "4f", "5d", "6p", "7s", "5f", "6d", "7p",
    ],
  );
  assert.equal(
    AUFBAU_ORDER.reduce((sum, s) => sum + s.capacity, 0),
    118,
  );
  for (const sub of AUFBAU_ORDER) {
    assert.equal(sub.capacity, sub.orbitals * 2, sub.id);
  }
});

test("parse cấu hình của cả 118 nguyên tố: tổng electron bằng Z, không vượt sức chứa", () => {
  assert.equal(ELEMENTS.length, 118);
  for (const element of ELEMENTS) {
    const occupancy = parseConfig(element.config);
    let total = 0;
    for (const [id, count] of occupancy) {
      const sub = SUBSHELL_BY_ID.get(id);
      assert.ok(sub, `${element.symbol}: phân lớp lạ ${id}`);
      assert.ok(
        count >= 1 && count <= sub.capacity,
        `${element.symbol}: ${id}${count} ngoài sức chứa ${sub.capacity}`,
      );
      total += count;
    }
    assert.equal(total, element.number, element.symbol);
  }
});

test("round-trip: chiếm chỗ dựng lại từ parse khớp chuỗi gốc (trừ thứ tự token của Ce)", () => {
  for (const element of ELEMENTS) {
    const occupancy = parseConfig(element.config);
    const rebuilt = AUFBAU_ORDER.filter((s) => occupancy.has(s.id))
      .map((s) => `${s.id}${occupancy.get(s.id)}`)
      .join(" ");
    if (element.symbol === "Ce") {
      // Dữ kiện viết "6s2 5d1 4f1"; thứ tự lấp là 6s → 4f → 5d.
      assert.equal(element.config.endsWith("6s2 5d1 4f1"), true);
      assert.equal(rebuilt.endsWith("6s2 4f1 5d1"), true);
    } else {
      assert.equal(rebuilt, element.config, element.symbol);
    }
  }
});

test("ngoại lệ Aufbau: đúng 20 nguyên tố, gồm Cr Cu Pd Ag Au", () => {
  const exceptions = ELEMENTS.filter(
    (e) => elementConfigInfo(e).isException,
  ).map((e) => e.symbol);
  assert.deepEqual(exceptions, [
    "Cr", "Cu", "Nb", "Mo", "Ru", "Rh", "Pd", "Ag", "La", "Ce",
    "Gd", "Pt", "Au", "Ac", "Th", "Pa", "U", "Np", "Cm", "Lr",
  ]);
});

test("dạng rút gọn dự đoán của ngoại lệ khớp sách giáo khoa", () => {
  const cr = elementConfigInfo(ELEMENT_BY_SYMBOL.get("Cr")!);
  assert.equal(cr.semantic, "[Ar] 3d5 4s1");
  assert.equal(cr.naiveSemantic, "[Ar] 3d4 4s2");

  const pd = elementConfigInfo(ELEMENT_BY_SYMBOL.get("Pd")!);
  assert.equal(pd.semantic, "[Kr] 4d10");
  assert.equal(pd.naiveSemantic, "[Kr] 4d8 5s2");

  // Nguyên tố thường: dự đoán trùng dạng thật của dữ kiện.
  for (const symbol of ["Fe", "O", "Na", "Zn", "Xe"]) {
    const info = elementConfigInfo(ELEMENT_BY_SYMBOL.get(symbol)!);
    assert.equal(info.isException, false, symbol);
    assert.equal(info.naiveSemantic, info.semantic, symbol);
  }
});

test("semanticForm tự dựng khớp configSemantic của dữ kiện ở nguyên tố thường", () => {
  for (const element of ELEMENTS) {
    const info = elementConfigInfo(element);
    if (info.isException || info.predicted) continue;
    assert.equal(
      semanticForm(element.number, parseConfig(element.config)),
      info.semantic,
      element.symbol,
    );
  }
});

test("cấu hình dự đoán: đúng 14 nguyên tố Db → Og mang dấu * của nguồn", () => {
  const predicted = ELEMENTS.filter(
    (e) => elementConfigInfo(e).predicted,
  ).map((e) => e.symbol);
  assert.deepEqual(predicted, [
    "Db", "Sg", "Bh", "Hs", "Mt", "Ds", "Rg",
    "Cn", "Nh", "Fl", "Mc", "Lv", "Ts", "Og",
  ]);
  // Dấu * không được lọt vào dạng hiển thị.
  assert.equal(elementConfigInfo(ELEMENT_BY_SYMBOL.get("Og")!).semantic.startsWith("*"), false);
});

test("Hund: Fe ở 3d là ↑↓ ↑ ↑ ↑ ↑ với 4 electron độc thân", () => {
  const fe = elementConfigInfo(ELEMENT_BY_SYMBOL.get("Fe")!);
  const d = fe.occupied.find((o) => o.subshell.id === "3d")!;
  assert.equal(d.electrons, 6);
  assert.deepEqual(hundBoxes(d.subshell, d.electrons), [
    "pair", "up", "up", "up", "up",
  ]);
  assert.equal(fe.unpaired, 4);
  assert.equal(fe.lastSubshell.id, "3d");
});

test("Hund: Cr có 6 electron độc thân, Pd không có electron độc thân nào", () => {
  const cr = elementConfigInfo(ELEMENT_BY_SYMBOL.get("Cr")!);
  assert.equal(cr.unpaired, 6); // 4s1 + 3d5, tất cả độc thân

  const pd = elementConfigInfo(ELEMENT_BY_SYMBOL.get("Pd")!);
  assert.equal(pd.unpaired, 0);
  const d = pd.occupied.find((o) => o.subshell.id === "4d")!;
  assert.deepEqual(hundBoxes(d.subshell, d.electrons), [
    "pair", "pair", "pair", "pair", "pair",
  ]);
});

test("hundBoxes: ở riêng trước, ghép đôi sau, ở mọi phân lớp", () => {
  for (const sub of AUFBAU_ORDER) {
    for (let e = 0; e <= sub.capacity; e++) {
      const boxes = hundBoxes(sub, e);
      assert.equal(boxes.length, sub.orbitals);
      const pairs = boxes.filter((b) => b === "pair").length;
      const ups = boxes.filter((b) => b === "up").length;
      assert.equal(pairs * 2 + ups, e, `${sub.id} với ${e} electron`);
      if (pairs > 0) assert.equal(ups + pairs, sub.orbitals);
    }
  }
});

test("trình tự phát lại: đủ Z bước, đúng thứ tự lấp, ngoại lệ hiện nguyên hình", () => {
  for (const element of ELEMENTS) {
    const seq = fillingSequence(element);
    assert.equal(seq.length, element.number, element.symbol);
    const orderIndex = seq.map((id) =>
      AUFBAU_ORDER.findIndex((s) => s.id === id),
    );
    assert.deepEqual(
      orderIndex,
      [...orderIndex].sort((a, b) => a - b),
      element.symbol,
    );
  }
  const cr = fillingSequence(ELEMENT_BY_SYMBOL.get("Cr")!);
  assert.deepEqual(cr.slice(-6), ["4s", "3d", "3d", "3d", "3d", "3d"]);
});

test("naiveAufbau ở hai đầu thang và ngoài thang", () => {
  assert.deepEqual([...naiveAufbau(1)], [["1s", 1]]);
  assert.equal(naiveAufbau(118).get("7p"), 6);
  assert.throws(() => naiveAufbau(119));
});

test("electron từng lớp suy từ cấu hình khớp trường shells của dữ kiện", () => {
  for (const element of ELEMENTS) {
    const byShell = new Map<number, number>();
    for (const [id, count] of parseConfig(element.config)) {
      const n = SUBSHELL_BY_ID.get(id)!.n;
      byShell.set(n, (byShell.get(n) ?? 0) + count);
    }
    const shells = [...byShell.entries()]
      .sort((a, b) => a[0] - b[0])
      .map(([, count]) => count);
    assert.deepEqual(shells, element.shells, element.symbol);
  }
});
