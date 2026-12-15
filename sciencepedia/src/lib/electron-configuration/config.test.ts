import { test } from "node:test";
import assert from "node:assert/strict";

import { ELEMENTS, ELEMENT_BY_SYMBOL } from "@/lib/periodic-table/elements";
import {
  AUFBAU_ORDER,
  SUBSHELL_BY_ID,
  elementConfigInfo,
  fillingSequence,
  MANUAL_FLIGHT_MS,
  fillingTiming,
  hundBoxes,
  naiveAufbau,
  parseConfig,
  semanticForm,
  shellCountsAt,
  shellSlotAngle,
  shellSlotForIndex,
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

test("shellCountsAt: mô hình Bohr đồng bộ trình tự lấp, kể cả nghịch 4s/3d", () => {
  const fe = ELEMENT_BY_SYMBOL.get("Fe")!;
  // Electron thứ 19 vào 4s (lớp 4) trước khi 3d có electron nào.
  assert.deepEqual(shellCountsAt(fe, 19), [2, 8, 8, 1]);
  assert.deepEqual(shellCountsAt(fe, 20), [2, 8, 8, 2]);
  assert.deepEqual(shellCountsAt(fe, 26), [2, 8, 14, 2]);
  assert.deepEqual(shellCountsAt(fe, 0), [0, 0, 0, 0]);

  const he = ELEMENT_BY_SYMBOL.get("He")!;
  assert.deepEqual(shellCountsAt(he, 1), [1]);
  assert.deepEqual(shellCountsAt(he, 2), [2]);

  // Ngoại lệ hiện nguyên hình trên vòng lớp: Cr kết thúc 3d5 4s1.
  const cr = ELEMENT_BY_SYMBOL.get("Cr")!;
  assert.deepEqual(shellCountsAt(cr, 24), [2, 8, 13, 1]);

  const og = ELEMENT_BY_SYMBOL.get("Og")!;
  assert.deepEqual(shellCountsAt(og, 118), [2, 8, 18, 32, 32, 18, 8]);
});

test("shellCountsAt đặt đủ Z khớp shells của dữ kiện cho cả 118 nguyên tố", () => {
  for (const element of ELEMENTS) {
    assert.deepEqual(
      shellCountsAt(element, element.number),
      element.shells,
      element.symbol,
    );
    // Mọi bước giữa chừng: tổng bằng số đã đặt, không lớp nào âm
    // hay vượt sức chứa 2n².
    for (const placed of [0, 1, Math.floor(element.number / 2), element.number]) {
      const counts = shellCountsAt(element, placed);
      assert.equal(
        counts.reduce((a, b) => a + b, 0),
        placed,
        `${element.symbol} @ ${placed}`,
      );
      counts.forEach((count, i) => {
        assert.ok(count >= 0 && count <= 2 * (i + 1) * (i + 1));
      });
    }
  }
});

test("shellSlotForIndex: đích đến chuyến bay khớp trình tự lấp", () => {
  const fe = ELEMENT_BY_SYMBOL.get("Fe")!;
  // Electron thứ 19 (index 18) vào 4s: lớp 4, electron đầu tiên của lớp.
  assert.deepEqual(shellSlotForIndex(fe, 18), {
    shell: 3,
    slot: 0,
    countInShell: 1,
  });
  // Electron cuối của Fe vào 3d: lớp 3 đủ 14 electron, slot cuối.
  assert.deepEqual(shellSlotForIndex(fe, 25), {
    shell: 2,
    slot: 13,
    countInShell: 14,
  });
  const he = ELEMENT_BY_SYMBOL.get("He")!;
  assert.deepEqual(shellSlotForIndex(he, 1), {
    shell: 0,
    slot: 1,
    countInShell: 2,
  });
  // Mọi nguyên tố, mọi electron: slot luôn là electron cuối của lớp
  // tại thời điểm đặt, và tổng khớp shellCountsAt.
  for (const element of ELEMENTS) {
    for (let i = 0; i < element.number; i++) {
      const { shell, slot, countInShell } = shellSlotForIndex(element, i);
      assert.equal(slot, countInShell - 1, `${element.symbol} #${i + 1}`);
      assert.equal(shellCountsAt(element, i + 1)[shell], countInShell);
    }
  }
});

test("fillingTiming: tuần tự tuyệt đối — bay xong + lắng xong mới tới electron kế", () => {
  // Mọi Z: một bước chứa trọn chuyến bay và khoảng lắng, nên hai
  // chuyến bay không bao giờ chồng nhau (trước đây bay = 2× nhịp bước).
  for (let z = 1; z <= 118; z++) {
    const t = fillingTiming(z);
    assert.equal(t.stepMs, t.flightMs + t.settleMs, `Z=${z}`);
    assert.ok(t.flightMs < t.stepMs, `Z=${z}`);
    assert.ok(t.settleMs >= 80, `Z=${z}`);
    assert.equal(t.totalMs, t.stepMs * z, `Z=${z}`);
  }
  // Fe (26): 327ms bay + 147ms lắng = 474ms/electron, ~12,3 giây.
  assert.deepEqual(fillingTiming(26), {
    flightMs: 327,
    settleMs: 147,
    stepMs: 474,
    totalMs: 12324,
  });
  // Og (118): co lại 200 + 90 = 290ms/electron, ~34,2 giây — không phút.
  assert.deepEqual(fillingTiming(118), {
    flightMs: 200,
    settleMs: 90,
    stepMs: 290,
    totalMs: 34220,
  });
  assert.ok(fillingTiming(118).totalMs < 36000);
  // Nhẹ nhất chậm nhất mỗi electron; bước tay còn chậm hơn.
  assert.equal(fillingTiming(1).flightMs, 400);
  assert.ok(MANUAL_FLIGHT_MS > fillingTiming(1).flightMs);
});

test("shellSlotAngle: các chấm trong lớp giãn đều một vòng", () => {
  const angles = [0, 1, 2, 3].map((slot) => shellSlotAngle(2, slot, 4));
  for (let i = 1; i < angles.length; i++) {
    assert.ok(Math.abs(angles[i] - angles[i - 1] - Math.PI / 2) < 1e-12);
  }
});
