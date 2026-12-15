import assert from "node:assert/strict";
import test from "node:test";

import {
  BAR_ANGLE,
  BAR_HALF_LENGTH,
  buildBarStars,
  buildBulgeStars,
  buildDiskStars,
  buildDustLanes,
  buildNebulae,
  majorArmAngle,
  mulberry32,
} from "./galaxy-geometry";
import { DISK_RADIUS, SUN_ANGLE, SUN_RADIUS_UNITS } from "@/lib/galaxy-data";

function positions(geometry: ReturnType<typeof buildDiskStars>) {
  return geometry.getAttribute("position");
}

test("RNG deterministic: cùng seed cho cùng dãy", () => {
  const a = mulberry32(42);
  const b = mulberry32(42);
  for (let i = 0; i < 100; i += 1) assert.equal(a(), b());
});

test("đĩa deterministic: cùng seed cho cùng toạ độ sao", () => {
  const one = buildDiskStars(2_000, 1001, { size: 0.032 });
  const two = buildDiskStars(2_000, 1001, { size: 0.032 });
  const p1 = positions(one);
  const p2 = positions(two);
  assert.equal(p1.count, 2_000);
  for (let i = 0; i < 50; i += 1) {
    assert.equal(p1.getX(i), p2.getX(i));
    assert.equal(p1.getZ(i), p2.getZ(i));
  }
});

test("mọi sao đĩa nằm trong bán kính đĩa và có cỡ riêng", () => {
  const geometry = buildDiskStars(8_000, 1002, { size: 0.055 });
  const p = positions(geometry);
  const sizes = geometry.getAttribute("aSize");
  assert.ok(sizes, "thiếu thuộc tính aSize cho shader");
  const distinct = new Set<number>();
  for (let i = 0; i < p.count; i += 1) {
    assert.ok(Math.hypot(p.getX(i), p.getZ(i)) <= DISK_RADIUS * 1.05);
    distinct.add(sizes.getX(i));
  }
  assert.ok(distinct.size > 100, "cỡ sao không được đồng nhất");
});

test("nhánh chính đi qua nhãn Perseus và gần nhãn Sagittarius", () => {
  const perseus = majorArmAngle(7.4);
  assert.ok(Math.abs(perseus - Math.PI * 0.95) < 1e-9);
  const sagittarius = majorArmAngle(6.2) + Math.PI;
  const diff = Math.abs(
    ((sagittarius - Math.PI * 1.75 + Math.PI * 3) % (Math.PI * 2)) - Math.PI,
  );
  assert.ok(diff < 0.2, `nhánh đối diện lệch nhãn Sagittarius ${diff} rad`);
});

test("có sao quanh vị trí Mặt Trời (cựa Orion)", () => {
  const geometry = buildDiskStars(30_000, 1001, { size: 0.032 });
  const p = positions(geometry);
  const sunX = Math.cos(SUN_ANGLE) * SUN_RADIUS_UNITS;
  const sunZ = Math.sin(SUN_ANGLE) * SUN_RADIUS_UNITS;
  let near = 0;
  for (let i = 0; i < p.count; i += 1) {
    if (Math.hypot(p.getX(i) - sunX, p.getZ(i) - sunZ) < 0.9) near += 1;
  }
  assert.ok(near > 120, `chỉ ${near} sao quanh Mặt Trời — cựa Orion quá thưa`);
});

test("thanh trung tâm kéo dài dọc trục thanh, không tròn", () => {
  const geometry = buildBarStars(6_000, 4101);
  const p = positions(geometry);
  const cos = Math.cos(BAR_ANGLE);
  const sin = Math.sin(BAR_ANGLE);
  let varAlong = 0;
  let varAcross = 0;
  let maxAlong = 0;
  for (let i = 0; i < p.count; i += 1) {
    const along = p.getX(i) * cos + p.getZ(i) * sin;
    const across = -p.getX(i) * sin + p.getZ(i) * cos;
    varAlong += along * along;
    varAcross += across * across;
    maxAlong = Math.max(maxAlong, Math.abs(along));
  }
  assert.ok(varAlong > varAcross * 6, "thanh phải dài hơn rộng rõ rệt");
  assert.ok(maxAlong > BAR_HALF_LENGTH * 0.8, "thanh phải vươn tới đầu thanh");
});

test("phần phình trong đặc và nhỏ hơn lớp ngoài", () => {
  const inner = positions(buildBulgeStars(4_000, 4201, true));
  const outer = positions(buildBulgeStars(4_000, 4202, false));
  const meanR = (p: typeof inner) => {
    let sum = 0;
    for (let i = 0; i < p.count; i += 1) {
      sum += Math.hypot(p.getX(i), p.getY(i), p.getZ(i));
    }
    return sum / p.count;
  };
  assert.ok(meanR(inner) < meanR(outer) * 0.75);
});

test("tinh vân và bụi nằm trong đĩa, cỡ lớn mềm", () => {
  for (const [geometry, minSize] of [
    [buildNebulae(500, 4301), 0.35],
    [buildDustLanes(500, 4401), 0.1],
  ] as const) {
    const p = positions(geometry);
    const sizes = geometry.getAttribute("aSize");
    for (let i = 0; i < p.count; i += 1) {
      assert.ok(Math.hypot(p.getX(i), p.getZ(i)) <= DISK_RADIUS * 1.02);
      assert.ok(sizes.getX(i) > minSize);
    }
  }
});
