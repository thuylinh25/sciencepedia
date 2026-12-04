import { test } from "node:test";
import assert from "node:assert/strict";

import { nearestPickCandidateId, type PickCandidate } from "./pick";

/** Phép chiếu giả: alt/az cộng thẳng thành pixel (1 độ = 10 px) để
 *  khoảng cách kỳ vọng tính tay được. */
const project = (altDeg: number, azDeg: number) => ({
  xPx: azDeg * 10,
  yPx: altDeg * 10,
});
const BOUNDS = { width: 1000, height: 800 };
const CANDIDATES: PickCandidate[] = [
  { id: "jupiter", altDeg: 40, azDeg: 50 }, // (500, 400)
  { id: "vega", altDeg: 60, azDeg: 20 }, // (200, 600)
];

test("bấm gần thiên thể nào nhất thì chọn thiên thể đó", () => {
  assert.equal(
    nearestPickCandidateId(CANDIDATES, project, 505, 395, 22, BOUNDS),
    "jupiter",
  );
  assert.equal(
    nearestPickCandidateId(CANDIDATES, project, 190, 610, 22, BOUNDS),
    "vega",
  );
});

test("bấm xa mọi thiên thể thì không chọn gì", () => {
  assert.equal(
    nearestPickCandidateId(CANDIDATES, project, 500, 100, 22, BOUNDS),
    null,
  );
});

test("thiên thể chiếu ra ngoài khung bị bỏ qua dù gần điểm bấm nhất", () => {
  const withOutside: PickCandidate[] = [
    ...CANDIDATES,
    { id: "ghost", altDeg: 40, azDeg: 120 }, // x = 1200 > width
  ];
  assert.equal(
    nearestPickCandidateId(withOutside, project, 995, 400, 22, BOUNDS),
    null,
  );
});

test("phép chiếu null (engine chưa sẵn sàng) bị bỏ qua", () => {
  assert.equal(
    nearestPickCandidateId(CANDIDATES, () => null, 500, 400, 22, BOUNDS),
    null,
  );
});

test("danh sách rỗng thì không chọn gì", () => {
  assert.equal(nearestPickCandidateId([], project, 0, 0, 22, BOUNDS), null);
});

import {
  constellationPickAtPoint,
  pointInScreenPolygon,
  type ConstellationShape,
} from "./pick";

const SQUARE = [
  { xPx: 100, yPx: 100 },
  { xPx: 300, yPx: 100 },
  { xPx: 300, yPx: 300 },
  { xPx: 100, yPx: 300 },
];

test("điểm trong/ngoài đa giác màn hình", () => {
  assert.equal(pointInScreenPolygon(200, 200, SQUARE), true);
  assert.equal(pointInScreenPolygon(50, 200, SQUARE), false);
  assert.equal(pointInScreenPolygon(200, 350, SQUARE), false);
});

/** Hình giả: đa giác vuông có đỉnh (độ cao, phương vị) chiếu thành
 *  đúng SQUARE ở trên qua phép chiếu giả (1 độ = 10 px). */
const SHAPE: ConstellationShape = {
  id: "const-test",
  anchor: { altDeg: 20, azDeg: 20 }, // (200, 200) — tâm hình
  vertices: [
    { altDeg: 10, azDeg: 10 },
    { altDeg: 10, azDeg: 30 },
    { altDeg: 30, azDeg: 30 },
    { altDeg: 30, azDeg: 10 },
  ],
};

test("bấm trong vùng ranh giới thì chọn đúng chòm sao", () => {
  assert.equal(
    constellationPickAtPoint([SHAPE], project, 150, 150, BOUNDS),
    "const-test",
  );
});

test("đa giác không xét được thì lùi về điểm neo trong bán kính 56px", () => {
  const untestable: ConstellationShape = {
    id: "const-untestable",
    anchor: { altDeg: 20, azDeg: 20 }, // neo chiếu tại (200, 200)
    vertices: [
      { altDeg: 10, azDeg: 10 },
      { altDeg: 10, azDeg: 500 }, // đỉnh rác → đa giác bị loại khỏi vòng vùng
      { altDeg: 30, azDeg: 30 },
    ],
  };
  assert.equal(
    constellationPickAtPoint([untestable], project, 215, 230, BOUNDS),
    "const-untestable", // cách neo ~34px — trong bán kính lùi
  );
  assert.equal(
    constellationPickAtPoint([untestable], project, 200, 350, BOUNDS),
    null, // cách neo 150px — quá bán kính lùi
  );
});

test("chòm có đỉnh chiếu ra xa bất thường bị loại khỏi vòng vùng, chỉ còn đường neo", () => {
  const wild: ConstellationShape = {
    id: "const-wild",
    anchor: { altDeg: 20, azDeg: 20 },
    vertices: [
      { altDeg: 10, azDeg: 10 },
      { altDeg: 10, azDeg: 500 }, // x = 5000 — ngoài khung mở rộng
      { altDeg: 30, azDeg: 30 },
    ],
  };
  // Điểm (150,150) nằm trong tam giác nếu đa giác được xét — nhưng đa
  // giác bị loại, và điểm cách neo ~70px > 56px nên không chọn gì.
  assert.equal(constellationPickAtPoint([wild], project, 150, 150, BOUNDS), null);
});

test("chòm dưới chân trời không bao giờ được chọn", () => {
  const below: ConstellationShape = {
    ...SHAPE,
    id: "const-below",
    anchor: { altDeg: -5, azDeg: 20 },
  };
  assert.equal(
    constellationPickAtPoint([below], project, 200, 200, BOUNDS),
    null,
  );
});
