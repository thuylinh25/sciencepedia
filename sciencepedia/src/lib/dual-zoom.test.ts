import assert from "node:assert/strict";
import { test } from "node:test";

import {
  IN_SPAN,
  IN_STOPS,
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
