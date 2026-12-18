import { test } from "node:test";
import assert from "node:assert/strict";

import {
  ambientParticles,
  materialSanity,
  motionTransform,
  MOTION_LIMITS,
  particleCount,
  resolveAccent,
  resolveEnvIntensity,
  resolveMotion,
} from "./presentation";

/**
 * Lõi trình bày Thế giới vi mô (nhóm A, 2026-12-18): khoá biên độ
 * chuyển động nhẹ, luật kẹp vật liệu và ngân sách hạt để đợt nâng
 * cấp hình ảnh không trượt thành trang trí gây rối hay tốn GPU thẻ.
 */

test("mặc định an toàn khi trang chưa khai presentation", () => {
  assert.equal(resolveMotion(undefined), "breathing");
  assert.equal(resolveMotion({}), "breathing");
  assert.equal(resolveMotion({ motion: "brownian" }), "brownian");
  assert.equal(resolveAccent(undefined), "#5aa8ff");
  assert.equal(resolveEnvIntensity(undefined), 0.35);
  assert.equal(resolveEnvIntensity({ envIntensity: Number.NaN }), 0.35);
  assert.equal(resolveEnvIntensity({ envIntensity: 5 }), 0.8);
  assert.equal(resolveEnvIntensity({ envIntensity: -1 }), 0);
});

test("vật liệu: kẹp roughness/metalness về khoảng sinh học", () => {
  const mirror = materialSanity({
    roughness: 0,
    metalness: 1,
    transparent: false,
  });
  assert.equal(mirror.roughness, 0.34);
  assert.equal(mirror.metalness, 0.45);
  const chalk = materialSanity({
    roughness: 1,
    metalness: 0,
    transparent: false,
  });
  assert.equal(chalk.roughness, 0.92);
  assert.equal(chalk.metalness, 0);
  // Có map thì hệ số chỉ kẹp nhẹ, không ghi đè ý đồ tác giả.
  const mapped = materialSanity({
    roughness: 1,
    metalness: 0.9,
    transparent: false,
    hasRoughnessMap: true,
    hasMetalnessMap: true,
  });
  assert.equal(mapped.roughness, 1);
  assert.equal(mapped.metalness, 0.6);
});

test("vật liệu: sheen/clearcoat nhẹ, giữ thông số tác giả đã khai", () => {
  const plain = materialSanity({
    roughness: 0.6,
    metalness: 0,
    transparent: false,
  });
  assert.equal(plain.sheen, 0.38);
  assert.equal(plain.clearcoat, 0.14);
  assert.equal(plain.envMapIntensity, 0.7);
  const authored = materialSanity({
    roughness: 0.6,
    metalness: 0,
    transparent: false,
    authoredClearcoat: 0.8,
    authoredSheen: 0.9,
  });
  assert.equal(authored.clearcoat, 0.8);
  assert.equal(authored.sheen, 0.9);
  const glassy = materialSanity({
    roughness: 0.6,
    metalness: 0,
    transparent: true,
  });
  assert.ok(glassy.sheen < plain.sheen);
  assert.ok(glassy.clearcoat < plain.clearcoat);
});

test("chuyển động thở/Brown không vượt biên độ đã khoá", () => {
  for (let t = 0; t < 120; t += 0.37) {
    const breath = motionTransform("breathing", t);
    assert.ok(
      Math.abs(breath.scale - 1) <= MOTION_LIMITS.breathingScale + 1e-9,
    );
    assert.ok(Math.abs(breath.offset[1]) <= MOTION_LIMITS.breathingDrift + 1e-9);
    const brown = motionTransform("brownian", t);
    assert.equal(brown.scale, 1);
    for (const v of brown.offset) {
      assert.ok(Math.abs(v) <= MOTION_LIMITS.brownianOffset + 1e-9);
    }
    for (const v of brown.rotation) {
      assert.ok(Math.abs(v) <= MOTION_LIMITS.brownianRotation + 1e-9);
    }
  }
  assert.deepEqual(motionTransform("still", 10), {
    scale: 1,
    offset: [0, 0, 0],
    rotation: [0, 0, 0],
  });
  // Envelope 0 = đứng yên tuyệt đối (tắt tự xoay/chọn phần).
  assert.equal(motionTransform("breathing", 3, 0).scale, 1);
  assert.deepEqual(motionTransform("brownian", 3, 0).offset, [0, 0, 0]);
});

test("ngân sách hạt: chi tiết 420/160, thẻ 72/0", () => {
  assert.equal(particleCount("detail", false), 420);
  assert.equal(particleCount("detail", true), 160);
  assert.equal(particleCount("card", false), 72);
  assert.equal(particleCount("card", true), 0);
});

test("hạt nằm trong vỏ cầu quanh mô hình, xác định theo seed", () => {
  const a = ambientParticles(420);
  const b = ambientParticles(420);
  assert.deepEqual(a.positions, b.positions);
  assert.equal(a.positions.length, 420 * 3);
  for (let i = 0; i < 420; i++) {
    const x = a.positions[i * 3];
    const y = a.positions[i * 3 + 1];
    const z = a.positions[i * 3 + 2];
    // Không hạt nào cắt vào mô hình (bán kính chuẩn hoá ~4).
    assert.ok(Math.hypot(x, z) > 4 || Math.abs(y) > 4);
    assert.ok(Math.hypot(x, y / 0.62, z) <= 19.01);
    for (let c = 0; c < 3; c++) {
      const v = a.colors[i * 3 + c];
      assert.ok(v >= 0 && v <= 1);
    }
  }
  assert.equal(ambientParticles(0).positions.length, 0);
});
