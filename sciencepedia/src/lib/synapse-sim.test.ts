import { test } from "node:test";
import assert from "node:assert/strict";

import {
  AP_THRESHOLD,
  CLEFT_WIDTH,
  DOCKED_VESICLES,
  POST_FACE_X,
  PRE_FACE_X,
  actionPotentialT,
  calciumAt,
  calciumChannelOpen,
  channelSeeds,
  gradedPotential,
  impulseAxonT,
  neurotransmitterAt,
  particleSeeds,
  receptorActivation,
  receptorSeeds,
  stageOf,
  vesicleDock,
  vesicleFuse,
  vesicleSeeds,
} from "./synapse-sim";

test("5 giai đoạn chia đều tiến trình", () => {
  assert.equal(stageOf(0), 0);
  assert.equal(stageOf(0.21), 1);
  assert.equal(stageOf(0.45), 2);
  assert.equal(stageOf(0.65), 3);
  assert.equal(stageOf(0.85), 4);
  assert.equal(stageOf(1), 4);
});

test("khe synapse nằm giữa hai mặt màng", () => {
  assert.ok(PRE_FACE_X < 0 && POST_FACE_X > 0);
  assert.ok(Math.abs(CLEFT_WIDTH - 1.1) < 1e-9);
});

test("xung sợi trục chỉ chạy ở giai đoạn 1", () => {
  assert.equal(impulseAxonT(0), 0);
  assert.ok(impulseAxonT(0.1) > 0 && impulseAxonT(0.1) < 1);
  assert.equal(impulseAxonT(0.2), 1);
});

test("kênh Ca2+ mở ở giai đoạn 2 rồi đóng lại", () => {
  assert.equal(calciumChannelOpen(0.1), 0);
  assert.ok(calciumChannelOpen(0.3) > 0.9);
  assert.equal(calciumChannelOpen(0.5), 0);
});

test("túi sẵn sàng neo màng trước khi hợp nhất; túi dự trữ đứng yên", () => {
  for (let i = 0; i < DOCKED_VESICLES; i++) {
    assert.equal(vesicleDock(0.39, i), 1);
    assert.equal(vesicleFuse(0.39, i), 0);
    assert.equal(vesicleFuse(0.6, i), 1);
  }
  assert.equal(vesicleDock(0.9, DOCKED_VESICLES + 2), 0);
  assert.equal(vesicleFuse(0.9, DOCKED_VESICLES + 2), 0);
});

test("chất dẫn truyền: chưa phóng thì ẩn, qua khe rồi gắn thụ thể", () => {
  const vesicles = vesicleSeeds();
  const receptors = receptorSeeds();
  const docks = vesicles.slice(0, DOCKED_VESICLES).map((v) => v.dock);
  const recs = receptors.map((r) => r.pos);
  const seeds = particleSeeds(80, DOCKED_VESICLES, 42);

  for (const s of seeds) {
    assert.equal(neurotransmitterAt(s, 0.3, docks, recs, 0)[3], 0);
  }
  // Giữa giai đoạn 3: phần lớn hạt đã ở trong khe (giữa hai mặt màng).
  const mid = seeds.map((s) => neurotransmitterAt(s, 0.58, docks, recs, 0));
  const inCleft = mid.filter(
    ([x, , , scale]) => scale > 0 && x > PRE_FACE_X - 0.2 && x < POST_FACE_X,
  ).length;
  assert.ok(inCleft > seeds.length * 0.6, `trong khe: ${inCleft}/${seeds.length}`);
  // Cuối giai đoạn 4: hạt đã áp sát mặt màng sau synapse.
  const bound = seeds.map((s) => neurotransmitterAt(s, 0.79, docks, recs, 0));
  const nearPost = bound.filter(([x]) => x > POST_FACE_X - 0.45).length;
  assert.ok(nearPost > seeds.length * 0.85, `gắn thụ thể: ${nearPost}/${seeds.length}`);
});

test("thụ thể chỉ kích hoạt ở giai đoạn 4 trở đi", () => {
  assert.equal(receptorActivation(0.5), 0);
  assert.ok(receptorActivation(0.79) > 0.9);
});

test("graded potential dâng trước, điện thế hoạt động chỉ sau ngưỡng", () => {
  assert.equal(actionPotentialT(0.7), -1);
  assert.ok(gradedPotential(0.8) > 0.4);
  assert.ok(gradedPotential(0.88) >= AP_THRESHOLD);
  assert.ok(actionPotentialT(0.9) > 0);
  assert.equal(actionPotentialT(1), 1);
});

test("Ca2+ từ ngoài tràn vào trong đầu tận cùng ở giai đoạn 2", () => {
  const channels = channelSeeds().map((c) => c.pos);
  const seeds = particleSeeds(48, channels.length, 7);
  const before = seeds.map((s) => calciumAt(s, 0.15, channels, 0)[0]);
  const after = seeds.map((s) => calciumAt(s, 0.45, channels, 0)[0]);
  const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
  assert.ok(mean(before) > PRE_FACE_X, "trước: Ca2+ ở dịch ngoại bào phía khe");
  assert.ok(mean(after) < PRE_FACE_X, "sau: Ca2+ đã vào trong đầu tận cùng");
});

test("hạt giống xác định: sinh hai lần cho cùng kết quả", () => {
  assert.deepEqual(vesicleSeeds(), vesicleSeeds());
  assert.deepEqual(receptorSeeds(), receptorSeeds());
  assert.deepEqual(particleSeeds(10, 8, 1), particleSeeds(10, 8, 1));
});
