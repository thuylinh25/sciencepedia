import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";

/**
 * Khoá bất biến đợt nâng hình nhóm B (2026-12-18): cảnh Tế bào động
 * vật + DNA dùng phản xạ môi trường cục bộ, trần DPR máy yếu, nhãn cỡ
 * cố định (không distanceFactor) và chuyển động trình bày tắt khi
 * giảm chuyển động — không hồi quy về nền phẳng/ambient cũ.
 */

const read = (rel: string) =>
  readFileSync(path.join(process.cwd(), rel), "utf8");

const cellScene = read("src/components/animal-cell/animal-cell-scene.tsx");
const dnaScene = read("src/components/micro-world/dna/dna-scene.tsx");
const dnaModel = read("src/components/micro-world/dna/dna-model.tsx");

test("cảnh tế bào: env cục bộ + DPR máy yếu + nhãn cố định", () => {
  assert.match(cellScene, /RoomEnvironment/);
  assert.match(cellScene, /detailDpr\(lowPower\)/);
  assert.match(cellScene, /SceneLabel/);
  assert.doesNotMatch(cellScene, /distanceFactor/);
  assert.match(cellScene, /useSceneFrameloop/);
});

test("cảnh tế bào: thở/hạt tắt khi giảm chuyển động, màng trong mờ nhẹ", () => {
  assert.match(cellScene, /usePrefersReducedMotion/);
  assert.match(cellScene, /animate=\{!reducedMotion\}/);
  assert.match(cellScene, /partOpacity=\{\{ membrane: 0\.88 \}\}/);
});

test("cảnh DNA: env cục bộ + dao động nhiệt có cổng giảm chuyển động", () => {
  assert.match(dnaScene, /RoomEnvironment/);
  assert.match(dnaScene, /detailDpr\(lowPower\)/);
  assert.match(dnaScene, /ThermalSway/);
  assert.match(dnaScene, /!reducedMotion && autoRotate && !focus/);
  assert.doesNotMatch(dnaScene, /distanceFactor/);
});

test("vật liệu DNA: ánh nghỉ theo màu base, phần mờ tắt phát sáng", () => {
  assert.match(dnaModel, /mat\.emissiveIntensity = 0\.07/);
  assert.match(dnaModel, /material\.emissiveIntensity = 0;/);
});
