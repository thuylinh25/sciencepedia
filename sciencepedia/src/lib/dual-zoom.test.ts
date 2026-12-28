import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

import {
  IN_SPAN,
  IN_STOPS,
  ORDERS_PER_SECOND,
  OUT_SPAN,
  OUT_STOPS,
  TOTAL_ORDERS,
  currentStop,
  dominantStop,
  dualFinished,
  elapsedSeconds,
  inExponent,
  inHeld,
  outExponent,
  remainingSeconds,
  sceneBlend,
  stopDistance,
  stopExponent,
} from "./dual-zoom";

const EPS = 1e-9;
const LOG_HUMAN = Math.log10(1.7);

test("hai chiều không dài bằng nhau: ra ~26,7 bậc, vào ~18,2 bậc", () => {
  assert.ok(Math.abs(OUT_SPAN - 26.71) < 0.01, `OUT_SPAN=${OUT_SPAN}`);
  assert.ok(Math.abs(IN_SPAN - 18.23) < 0.01, `IN_SPAN=${IN_SPAN}`);
  assert.equal(TOTAL_ORDERS, OUT_SPAN);
  assert.ok(OUT_SPAN - IN_SPAN > 8, "phía ra dài hơn phía vào hơn 8 bậc");
});

test("cùng tốc độ: hai phía luôn cách con người một khoảng log bằng nhau", () => {
  for (const d of [0, 1, 5.5, 10, 18, IN_SPAN]) {
    const outTravelled = outExponent(d) - LOG_HUMAN;
    const inTravelled = LOG_HUMAN - inExponent(d);
    assert.ok(
      Math.abs(outTravelled - inTravelled) < EPS,
      `d=${d}: ra đi ${outTravelled}, vào đi ${inTravelled}`,
    );
    assert.ok(Math.abs(outTravelled - d) < EPS);
  }
});

test("phía vào chạm giới hạn ở ~18,2 giây rồi dừng chờ, phía ra đi tiếp", () => {
  assert.equal(inHeld(IN_SPAN - 0.01), false);
  assert.equal(inHeld(IN_SPAN), true);
  // Từ lúc chạm giới hạn tới hết chuyến, số mũ phía vào đứng yên ở −18
  // trong khi phía ra vẫn tăng.
  for (const d of [IN_SPAN, 21, 24, TOTAL_ORDERS]) {
    assert.ok(Math.abs(inExponent(d) - -18) < EPS, `d=${d}`);
  }
  assert.ok(outExponent(21) > outExponent(IN_SPAN));
  assert.ok(Math.abs(outExponent(TOTAL_ORDERS) - Math.log10(8.8e26)) < EPS);
  assert.equal(dualFinished(TOTAL_ORDERS - 0.01), false);
  assert.equal(dualFinished(TOTAL_ORDERS), true);
});

test("thời gian: 1 bậc mỗi giây, toàn chuyến ~26,7 giây", () => {
  assert.equal(elapsedSeconds(0), 0);
  assert.ok(Math.abs(elapsedSeconds(TOTAL_ORDERS) - 26.71) < 0.01);
  assert.ok(Math.abs(elapsedSeconds(10) + remainingSeconds(10) - TOTAL_ORDERS) < EPS);
  assert.equal(remainingSeconds(TOTAL_ORDERS), 0);
});

test("khoảng tới từng trạm khớp số mũ của trạm", () => {
  const earth = OUT_STOPS.find((s) => s.id === "earth")!;
  assert.ok(Math.abs(stopDistance(earth) - (Math.log10(1.2756e7) - LOG_HUMAN)) < EPS);
  assert.equal(stopExponent(earth), 7);
  const milky = OUT_STOPS.find((s) => s.id === "milky-way")!;
  assert.equal(stopExponent(milky), 21);
  const universe = OUT_STOPS.find((s) => s.id === "universe")!;
  assert.equal(stopExponent(universe), 27);
  const atom = IN_STOPS.find((s) => s.id === "atom")!;
  assert.equal(stopExponent(atom), -10);
  const quark = IN_STOPS.find((s) => s.id === "quark-limit")!;
  assert.equal(stopExponent(quark), -18);
  assert.ok(Math.abs(stopDistance(quark) - IN_SPAN) < EPS);
  assert.ok(Math.abs(stopDistance(universe) - OUT_SPAN) < EPS);
});

test("trạm hai phía xếp đúng thứ tự khoảng cách tăng dần", () => {
  for (const stops of [OUT_STOPS, IN_STOPS]) {
    const distances = stops.map(stopDistance);
    for (let i = 1; i < distances.length; i += 1) {
      assert.ok(distances[i] > distances[i - 1], `${stops[i].id} không xa hơn trạm trước`);
    }
    assert.equal(distances[0], 0, "trạm đầu là con người, khoảng 0");
  }
});

test("nhảy tới trạm bằng chip: d của trạm đặt đúng số mũ hai phía", () => {
  // Bấm chip Ngân Hà: phía ra ở 10²¹, phía vào đã qua giới hạn và dừng chờ
  // (21 bậc > 18,2) — đúng hệ quả của cùng tốc độ, không nắn.
  const milky = OUT_STOPS.find((s) => s.id === "milky-way")!;
  const dMilky = stopDistance(milky);
  assert.equal(Math.round(outExponent(dMilky)), 21);
  assert.equal(inHeld(dMilky), true);
  assert.ok(Math.abs(inExponent(dMilky) - -18) < EPS);

  // Bấm chip Nguyên tử: phía vào ở 10⁻¹⁰, phía ra mới ~10¹⁰ m —
  // giữa Trái Đất và Hệ Mặt Trời, chưa tới trạm nào.
  const atom = IN_STOPS.find((s) => s.id === "atom")!;
  const dAtom = stopDistance(atom);
  assert.equal(Math.round(inExponent(dAtom)), -10);
  assert.equal(Math.round(outExponent(dAtom)), 10);
  assert.equal(currentStop(OUT_STOPS, dAtom, "out").id, "solar-system");
  // Nhưng cảnh đang chiếm khung lúc đó vẫn là Trái Đất thu nhỏ, nên chú
  // thích theo cảnh chiếm khung, không theo trạm gần nhất.
  assert.equal(dominantStop(OUT_STOPS, dAtom, "out").id, "earth");
  assert.equal(dominantStop(IN_STOPS, dAtom, "in").id, "atom");
});

test("trạm hiện tại theo chú thích: gần nhất theo khoảng log", () => {
  assert.equal(currentStop(OUT_STOPS, 0, "out").id, "human");
  assert.equal(currentStop(IN_STOPS, 0, "in").id, "palm");
  assert.equal(currentStop(IN_STOPS, TOTAL_ORDERS, "in").id, "quark-limit");
  assert.equal(currentStop(OUT_STOPS, TOTAL_ORDERS, "out").id, "universe");
  const cell = IN_STOPS.find((s) => s.id === "cell")!;
  assert.equal(currentStop(IN_STOPS, stopDistance(cell), "in").id, "cell");
});

test("hoà mờ cảnh: tại trạm thì cảnh trạm rõ nét, giữa đoạn thì hai cảnh chia nhau", () => {
  const earth = OUT_STOPS.find((s) => s.id === "earth")!;
  const atEarth = sceneBlend(OUT_STOPS, stopDistance(earth), "out");
  assert.equal(atEarth[0].stop.id, "earth");
  assert.ok(atEarth[0].opacity > 0.99);

  const solar = OUT_STOPS.find((s) => s.id === "solar-system")!;
  const mid = (stopDistance(earth) + stopDistance(solar)) / 2;
  const blends = sceneBlend(OUT_STOPS, mid, "out");
  const total = blends.reduce((sum, b) => sum + b.opacity, 0);
  assert.ok(Math.abs(total - 1) < EPS, "tổng độ mờ luôn bằng 1");
  for (const b of blends) {
    assert.ok(b.scale >= 0.3 && b.scale <= 3, "hệ số phóng trong khoảng an toàn");
  }

  // Phía vào sau giới hạn: cảnh giới hạn đứng yên, rõ nét, không phóng nữa.
  const heldA = sceneBlend(IN_STOPS, IN_SPAN + 2, "in");
  const heldB = sceneBlend(IN_STOPS, TOTAL_ORDERS, "in");
  assert.deepEqual(
    heldA.map((b) => [b.stop.id, b.opacity, b.scale]),
    heldB.map((b) => [b.stop.id, b.opacity, b.scale]),
  );
  assert.equal(heldA[heldA.length - 1].stop.id, "quark-limit");
});

test("d ngoài khoảng bị kẹp, không vỡ toán", () => {
  assert.equal(outExponent(-5), LOG_HUMAN);
  assert.equal(inExponent(-5), LOG_HUMAN);
  assert.ok(Math.abs(outExponent(999) - Math.log10(8.8e26)) < EPS);
  assert.ok(Math.abs(inExponent(999) - -18) < EPS);
});

import {
  PLAYBACK_SPEEDS,
  advanceDual,
  clampSide,
  relockSync,
  sideExponent,
  sideFinished,
} from "./dual-zoom";

test("trạm mới: nhóm thiên hà, cơ quan, phân tử đúng thứ tự thang", () => {
  const outIds = OUT_STOPS.map((s) => s.id);
  const inIds = IN_STOPS.map((s) => s.id);
  assert.deepEqual(outIds, ["human", "earth", "solar-system", "milky-way", "galaxy-group", "universe"]);
  assert.deepEqual(inIds, ["palm", "organ", "cell", "dna", "molecule", "atom", "nucleus", "proton", "quark-limit"]);
  // Kích thước đơn điệu theo chiều đi và nằm trong khoảng đã công bố
  for (let i = 1; i < OUT_STOPS.length; i += 1)
    assert.ok(OUT_STOPS[i].metres > OUT_STOPS[i - 1].metres, OUT_STOPS[i].id);
  for (let i = 1; i < IN_STOPS.length; i += 1)
    assert.ok(IN_STOPS[i].metres < IN_STOPS[i - 1].metres, IN_STOPS[i].id);
  const group = OUT_STOPS.find((s) => s.id === "galaxy-group")!;
  assert.ok(group.metres > 5e22 && group.metres < 2e23, `galaxy-group=${group.metres}`);
  const organ = IN_STOPS.find((s) => s.id === "organ")!;
  assert.ok(organ.metres >= 0.05 && organ.metres <= 1, `organ=${organ.metres}`);
  const molecule = IN_STOPS.find((s) => s.id === "molecule")!;
  assert.ok(molecule.metres > 1e-10 && molecule.metres < 1e-9, `molecule=${molecule.metres}`);
  // Mọi trạm có giải thích + sự kiện song ngữ; mô hình minh hoạ được đánh dấu
  for (const s of [...OUT_STOPS, ...IN_STOPS]) {
    assert.ok(s.explain.length > 10 && s.explainEn.length > 10, s.id);
    assert.ok(s.fact.length > 10 && s.factEn.length > 10, s.id);
  }
  for (const id of ["atom", "nucleus", "proton", "quark-limit", "molecule"])
    assert.equal(IN_STOPS.find((s) => s.id === id)!.illustrative, true, id);
});

test("đồng bộ vẫn là lõi: advanceDual sync giữ cùng khoảng, phía vào dừng chờ", () => {
  const s = advanceDual({ out: 0, inn: 0 }, 10, 1, "sync", { out: true, inn: true });
  assert.ok(Math.abs(s.out - 10) < EPS && Math.abs(s.inn - 10) < EPS);
  const held = advanceDual({ out: 20, inn: IN_SPAN }, 3, 1, "sync", { out: true, inn: true });
  assert.ok(Math.abs(held.out - 23) < EPS);
  assert.ok(Math.abs(held.inn - IN_SPAN) < EPS, "phía vào đứng yên ở giới hạn");
  const done = advanceDual({ out: OUT_SPAN - 1, inn: IN_SPAN }, 5, 1, "sync", { out: true, inn: true });
  assert.equal(sideFinished("out", done.out), true);
  assert.equal(sideFinished("in", done.inn), true);
});

test("độc lập: chỉ phía đang phát tiến; phía hoàn thành đứng yên", () => {
  const s = advanceDual({ out: 5, inn: 5 }, 2, 1, "independent", { out: true, inn: false });
  assert.ok(Math.abs(s.out - 7) < EPS && Math.abs(s.inn - 5) < EPS);
  const s2 = advanceDual({ out: OUT_SPAN, inn: 0 }, 4, 2, "independent", { out: true, inn: true });
  assert.ok(Math.abs(s2.out - OUT_SPAN) < EPS, "phía ra đã hoàn thành không đi quá đích");
  assert.ok(Math.abs(s2.inn - 8) < EPS, "tốc độ 2x nhân đôi bước đi");
});

test("tốc độ phát 0.5/1/2/4 nhân đúng bước đi; kẹp biên hai phía", () => {
  assert.deepEqual([...PLAYBACK_SPEEDS], [0.5, 1, 2, 4]);
  for (const speed of PLAYBACK_SPEEDS) {
    const s = advanceDual({ out: 0, inn: 0 }, 2, speed, "sync", { out: true, inn: true });
    assert.ok(Math.abs(s.out - 2 * speed) < EPS, `speed=${speed}`);
  }
  assert.equal(clampSide("out", -3), 0);
  assert.equal(clampSide("in", 999), IN_SPAN);
  assert.equal(clampSide("out", 999), OUT_SPAN);
});

test("khoá lại đồng bộ lấy khoảng phía ra; số mũ từng phía đúng", () => {
  const locked = relockSync({ out: 21, inn: 3 });
  assert.ok(Math.abs(locked.out - 21) < EPS);
  assert.ok(Math.abs(locked.inn - IN_SPAN) < EPS, "phía vào kẹp ở giới hạn khi phía ra đã qua 18,2");
  const locked2 = relockSync({ out: 10, inn: 17 });
  assert.ok(Math.abs(locked2.inn - 10) < EPS);
  assert.ok(Math.abs(sideExponent("out", 0) - LOG_HUMAN) < EPS);
  assert.ok(Math.abs(sideExponent("in", IN_SPAN) - -18) < EPS);
  assert.ok(Math.abs(sideExponent("out", OUT_SPAN) - Math.log10(8.8e26)) < EPS);
});

test("hai đoạn hình trong public/video dài đúng bằng hành trình của từng phía", () => {
  // Trang tua phim theo d / ORDERS_PER_SECOND: đổi tốc độ hay kích thước trạm
  // mà quên dựng lại phim thì hình lệch thước, và không gì khác báo.
  for (const [file, span] of [["ra", OUT_SPAN], ["vao", IN_SPAN]] as const) {
    const buf = readFileSync(`public/video/dual-zoom-${file}.mp4`);
    const at = buf.indexOf("mvhd") + 4;
    const seconds = buf.readUInt32BE(at + 16) / buf.readUInt32BE(at + 12);
    assert.ok(Math.abs(seconds - span / ORDERS_PER_SECOND) < 0.07, `${file}: ${seconds} s`);
  }
});
