import { useEffect, useMemo } from "react";
import * as THREE from "three";

import {
  BULGE_RADIUS,
  DISK_RADIUS,
  DISK_THICKNESS,
  SUN_ANGLE,
  SUN_RADIUS_UNITS,
} from "@/lib/galaxy-data";

/**
 * Sinh hình học Ngân Hà — toán thuần, deterministic theo seed.
 *
 * Mô hình: thiên hà xoắn ốc CÓ THANH. Hai nhánh chính (qua đúng vị trí nhãn
 * Perseus và Sagittarius trong `GALAXY_FEATURES`), hai nhánh phụ yếu hơn,
 * cựa Orion ngắn đi qua vị trí Mặt Trời, thanh trung tâm kéo dài nuôi hai
 * nhánh chính, phần phình hai lớp và quầng thưa.
 *
 * Nhánh là xoắn ốc loga với góc pitch ~13° — dải đo được của Ngân Hà.
 * Pha nhánh neo tại điểm nhãn Perseus (r = 7,4; θ = 0,95π) nên nhãn luôn
 * nằm trên nhánh của nó, và nhánh đối diện tự đi qua gần nhãn Sagittarius.
 *
 * Mọi lớp dùng RNG có seed (mulberry32): cùng seed cho cùng thiên hà ở mọi
 * lần tải, mọi máy — điều kiện để test khoá được cấu trúc và để ảnh thẻ
 * không đổi giữa hai lần chụp. Đây vẫn là mô hình minh hoạ: vị trí từng sao
 * là giả lập, chỉ cấu trúc tổng thể và các mốc có nhãn là theo quan sát.
 */

/** RNG deterministic nhỏ, đủ tốt cho rải điểm. */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Phân phối chuẩn xấp xỉ bằng tổng ba số đều — rẻ và bị chặn ở ±1. */
function gaussian(rng: () => number): number {
  return (rng() + rng() + rng() - 1.5) / 1.5;
}

/** Góc pitch của nhánh xoắn ốc, radian (~13°). */
export const ARM_PITCH = (13 * Math.PI) / 180;
const ARM_K = 1 / Math.tan(ARM_PITCH);

/** Neo pha nhánh chính A tại nhãn Perseus. */
const ARM_REF_RADIUS = 7.4;
const ARM_REF_ANGLE = Math.PI * 0.95;

/** Góc của nhánh chính A tại bán kính r. */
export function majorArmAngle(radius: number): number {
  return ARM_REF_ANGLE + ARM_K * Math.log(radius / ARM_REF_RADIUS);
}

/**
 * Trục thanh trung tâm: hướng của nhánh chính tại đầu thanh, để thanh
 * "nuôi" thẳng vào hai nhánh chính như thiên hà thanh thật.
 */
export const BAR_ANGLE = majorArmAngle(2.6);
export const BAR_HALF_LENGTH = 2.6;

type ArmSpec = {
  /** Lệch pha so với nhánh chính A */
  phase: number;
  /** Trọng số mật độ tương đối */
  weight: number;
  /** Bán kính bắt đầu/kết thúc của nhánh */
  rMin: number;
  rMax: number;
  /** Độ tản ngang tương đối */
  spread: number;
  /** Neo pha riêng (cựa Orion neo tại Mặt Trời) */
  anchor?: { radius: number; angle: number };
};

const ARMS: readonly ArmSpec[] = [
  // Hai nhánh chính đối diện nhau
  { phase: 0, weight: 1, rMin: 2.0, rMax: DISK_RADIUS, spread: 1 },
  { phase: Math.PI, weight: 0.92, rMin: 2.0, rMax: DISK_RADIUS, spread: 1 },
  // Hai nhánh phụ, thưa và tản hơn
  { phase: Math.PI / 2, weight: 0.42, rMin: 2.6, rMax: DISK_RADIUS * 0.92, spread: 1.5 },
  { phase: (3 * Math.PI) / 2, weight: 0.36, rMin: 2.6, rMax: DISK_RADIUS * 0.88, spread: 1.6 },
  // Cựa Orion: đoạn ngắn neo đúng vị trí Mặt Trời
  {
    phase: 0,
    weight: 0.3,
    rMin: 3.6,
    rMax: 7.4,
    spread: 0.8,
    anchor: { radius: SUN_RADIUS_UNITS, angle: SUN_ANGLE },
  },
];

function armAngle(arm: ArmSpec, radius: number): number {
  if (arm.anchor) {
    return arm.anchor.angle + ARM_K * Math.log(radius / arm.anchor.radius);
  }
  return majorArmAngle(radius) + arm.phase;
}

/**
 * Biến thiên mật độ dọc nhánh: vài sóng sin chồng nhau tạo chỗ dày chỗ thưa
 * và các cụm sao, thay vì mật độ đều dọc một đường cong hoàn hảo.
 */
function densityWave(radius: number, phase: number): number {
  return (
    0.62 +
    0.38 * Math.sin(radius * 2.1 + phase * 3.7) *
      Math.sin(radius * 0.83 - phase * 1.9)
  );
}

const CORE_COLOR = new THREE.Color("#ffe3b3");
const MID_COLOR = new THREE.Color("#eef1ff");
const ARM_COLOR = new THREE.Color("#8fb4ff");
const YOUNG_COLOR = new THREE.Color("#bcd6ff");
const OLD_COLOR = new THREE.Color("#ffd9a0");

export type StarFieldOptions = {
  /** Kích thước điểm cơ sở (đơn vị cảnh) */
  size: number;
  /** Độ biến thiên kích thước 0..1 */
  sizeSpread?: number;
  /** Tản ngang của nhánh nhân thêm */
  spreadScale?: number;
  /** Tỉ lệ sao trẻ xanh trong nhánh */
  youngFraction?: number;
};

/**
 * Một lớp sao của đĩa: rải theo các nhánh + một phần nền đĩa thưa giữa các
 * nhánh (sao thật không chỉ nằm trên nhánh).
 */
export function buildDiskStars(
  count: number,
  seed: number,
  options: StarFieldOptions,
): THREE.BufferGeometry {
  const rng = mulberry32(seed);
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const sizes = new Float32Array(count);
  const scratch = new THREE.Color();
  const totalWeight = ARMS.reduce((sum, arm) => sum + arm.weight, 0);
  const spreadScale = options.spreadScale ?? 1;
  const sizeSpread = options.sizeSpread ?? 0.7;
  const youngFraction = options.youngFraction ?? 0.35;

  // Tâm cụm sao dọc các nhánh: một phần sao rải quanh các tâm này.
  const clusters: { x: number; z: number; r: number }[] = [];
  for (let c = 0; c < 220; c += 1) {
    const arm = ARMS[Math.floor(rng() * 2)]; // cụm chủ yếu ở nhánh chính
    const radius = arm.rMin + Math.pow(rng(), 0.8) * (arm.rMax - arm.rMin);
    const angle = armAngle(arm, radius) + gaussian(rng) * 0.05;
    clusters.push({
      x: Math.cos(angle) * radius,
      z: Math.sin(angle) * radius,
      r: 0.08 + rng() * 0.3,
    });
  }

  let placed = 0;
  let guard = 0;
  while (placed < count && guard < count * 30) {
    guard += 1;
    const roll = rng();
    let x: number;
    let z: number;
    let radius: number;
    let inArm = true;

    if (roll < 0.16) {
      // Quanh tâm cụm sao
      const cluster = clusters[Math.floor(rng() * clusters.length)];
      x = cluster.x + gaussian(rng) * cluster.r;
      z = cluster.z + gaussian(rng) * cluster.r;
      radius = Math.hypot(x, z);
      if (radius > DISK_RADIUS * 1.02 || radius < 0.6) continue;
    } else if (roll < 0.34) {
      // Nền đĩa giữa các nhánh
      inArm = false;
      radius = Math.pow(rng(), 0.55) * DISK_RADIUS;
      const angle = rng() * Math.PI * 2;
      x = Math.cos(angle) * radius;
      z = Math.sin(angle) * radius;
    } else {
      // Trên nhánh, chọn theo trọng số
      let pick = rng() * totalWeight;
      let arm = ARMS[0];
      for (const candidate of ARMS) {
        pick -= candidate.weight;
        if (pick <= 0) {
          arm = candidate;
          break;
        }
      }
      radius =
        arm.rMin + Math.pow(rng(), 0.72) * (arm.rMax - arm.rMin);
      // Chỗ thưa dọc nhánh bị loại bớt — mật độ không đều
      if (rng() > densityWave(radius, arm.phase)) continue;
      const t = radius / DISK_RADIUS;
      const spread = (0.06 + 0.3 * t) * arm.spread * spreadScale;
      const angle = armAngle(arm, radius) + gaussian(rng) * spread;
      const jitter = gaussian(rng) * 0.1 * (0.4 + t);
      x = Math.cos(angle) * radius + jitter;
      z = Math.sin(angle) * radius + jitter;
    }

    const t = Math.min(1, radius / DISK_RADIUS);
    // Đĩa phồng ở tâm, mỏng dần ra rìa; sao trẻ bám mặt phẳng hơn sao già
    const young = inArm && rng() < youngFraction;
    const thickness =
      DISK_THICKNESS * (1 + 3.2 * Math.exp(-radius / 1.7)) * (young ? 0.55 : 1);
    const y = gaussian(rng) * thickness;

    positions[placed * 3] = x;
    positions[placed * 3 + 1] = y;
    positions[placed * 3 + 2] = z;

    scratch
      .copy(CORE_COLOR)
      .lerp(MID_COLOR, Math.min(1, t * 1.9))
      .lerp(ARM_COLOR, Math.max(0, t * 1.5 - 0.45));
    if (young) scratch.lerp(YOUNG_COLOR, 0.65);
    else if (rng() < 0.22) scratch.lerp(OLD_COLOR, 0.5);

    const dim = 0.45 + Math.pow(rng(), 1.6) * 0.85;
    colors[placed * 3] = scratch.r * dim;
    colors[placed * 3 + 1] = scratch.g * dim;
    colors[placed * 3 + 2] = scratch.b * dim;
    sizes[placed] =
      options.size * (1 - sizeSpread / 2 + rng() * sizeSpread) *
      (young ? 1.15 : 1);
    placed += 1;
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  geometry.setAttribute("aSize", new THREE.BufferAttribute(sizes, 1));
  geometry.setDrawRange(0, placed);
  return geometry;
}

/** Thanh trung tâm: dải sao già kéo dài, đặc ở giữa, thưa dần hai đầu. */
export function buildBarStars(count: number, seed: number): THREE.BufferGeometry {
  const rng = mulberry32(seed);
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const sizes = new Float32Array(count);
  const scratch = new THREE.Color();
  const cos = Math.cos(BAR_ANGLE);
  const sin = Math.sin(BAR_ANGLE);

  for (let i = 0; i < count; i += 1) {
    // Dồn về giữa thanh nhưng vẫn kéo dài rõ hai đầu
    const along = gaussian(rng) * BAR_HALF_LENGTH * 0.98;
    const width = 0.52 * (1 - Math.abs(along) / (BAR_HALF_LENGTH * 1.6));
    const across = gaussian(rng) * Math.max(0.08, width);
    positions[i * 3] = along * cos - across * sin;
    positions[i * 3 + 1] = gaussian(rng) * 0.16;
    positions[i * 3 + 2] = along * sin + across * cos;

    scratch.setHSL(0.09 + rng() * 0.02, 0.72, 0.52 + rng() * 0.3);
    const dim = 0.5 + Math.pow(rng(), 1.5) * 0.8;
    colors[i * 3] = scratch.r * dim;
    colors[i * 3 + 1] = scratch.g * dim;
    colors[i * 3 + 2] = scratch.b * dim;
    sizes[i] = 0.038 * (0.6 + rng() * 0.8);
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  geometry.setAttribute("aSize", new THREE.BufferAttribute(sizes, 1));
  return geometry;
}

/**
 * Phần phình trung tâm hai lớp: lõi trong đặc, ấm; lớp ngoài loãng hơn.
 * `inner` chọn lớp. Hình dẹt (nén trục đứng) như phần phình thật.
 */
export function buildBulgeStars(
  count: number,
  seed: number,
  inner: boolean,
): THREE.BufferGeometry {
  const rng = mulberry32(seed);
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const sizes = new Float32Array(count);
  const scratch = new THREE.Color();
  const radiusScale = inner ? BULGE_RADIUS * 0.45 : BULGE_RADIUS;

  for (let i = 0; i < count; i += 1) {
    const r = Math.pow(rng(), inner ? 0.38 : 0.5) * radiusScale;
    const theta = rng() * Math.PI * 2;
    const phi = Math.acos(2 * rng() - 1);
    positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
    positions[i * 3 + 1] = r * Math.cos(phi) * (inner ? 0.5 : 0.42);
    positions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta) * 0.78;

    // Sáng dần về tâm: gradient độ sáng của phần phình
    const centreBoost = 1 - r / radiusScale;
    scratch.setHSL(0.095, 0.78, 0.5 + rng() * 0.28 + centreBoost * 0.14);
    const dim = 0.55 + Math.pow(rng(), 1.4) * 0.75;
    colors[i * 3] = scratch.r * dim;
    colors[i * 3 + 1] = scratch.g * dim;
    colors[i * 3 + 2] = scratch.b * dim;
    sizes[i] = (inner ? 0.04 : 0.05) * (0.6 + rng() * 0.9);
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  geometry.setAttribute("aSize", new THREE.BufferAttribute(sizes, 1));
  return geometry;
}

/**
 * Tinh vân phát xạ trong nhánh: đốm mềm lớn, màu hồng H-alpha tiết chế và
 * vài đốm lam phản xạ. Ít và mờ — trang trí quá tay sẽ thành kẹo màu.
 */
export function buildNebulae(count: number, seed: number): THREE.BufferGeometry {
  const rng = mulberry32(seed);
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const sizes = new Float32Array(count);
  const scratch = new THREE.Color();
  const hAlpha = new THREE.Color("#d98aa5");
  const reflection = new THREE.Color("#7db4ff");

  for (let i = 0; i < count; i += 1) {
    const arm = ARMS[Math.floor(rng() * 2)];
    const radius = 2.6 + Math.pow(rng(), 0.8) * (DISK_RADIUS - 2.8);
    const angle = armAngle(arm, radius) + gaussian(rng) * 0.06;
    positions[i * 3] = Math.cos(angle) * radius;
    positions[i * 3 + 1] = gaussian(rng) * DISK_THICKNESS * 0.7;
    positions[i * 3 + 2] = Math.sin(angle) * radius;

    scratch.copy(rng() < 0.78 ? hAlpha : reflection);
    const dim = 0.25 + rng() * 0.5;
    colors[i * 3] = scratch.r * dim;
    colors[i * 3 + 1] = scratch.g * dim;
    colors[i * 3 + 2] = scratch.b * dim;
    sizes[i] = 0.4 + Math.pow(rng(), 2) * 1.0;
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  geometry.setAttribute("aSize", new THREE.BufferAttribute(sizes, 1));
  return geometry;
}

/**
 * Vệt bụi tối: nằm lệch về phía trong của nhánh chính (mặt trong đón sóng
 * mật độ), vẽ bằng blending thường màu gần đen để che sáng phía sau.
 */
export function buildDustLanes(count: number, seed: number): THREE.BufferGeometry {
  const rng = mulberry32(seed);
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const sizes = new Float32Array(count);

  for (let i = 0; i < count; i += 1) {
    const arm = ARMS[Math.floor(rng() * 2)];
    const radius = 2.2 + Math.pow(rng(), 0.75) * (DISK_RADIUS - 2.4);
    // Lệch vào trong so với trục nhánh một chút
    const angle = armAngle(arm, radius) - 0.05 + gaussian(rng) * 0.1;
    positions[i * 3] = Math.cos(angle) * radius;
    positions[i * 3 + 1] = gaussian(rng) * DISK_THICKNESS * 0.55;
    positions[i * 3 + 2] = Math.sin(angle) * radius;
    colors[i * 3] = 0.012;
    colors[i * 3 + 1] = 0.01;
    colors[i * 3 + 2] = 0.016;
    sizes[i] = 0.12 + Math.pow(rng(), 1.6) * 0.38;
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  geometry.setAttribute("aSize", new THREE.BufferAttribute(sizes, 1));
  return geometry;
}

/** Quầng thiên hà: cụm sao cầu thưa quanh đĩa. */
export function buildHaloStars(count: number, seed: number): THREE.BufferGeometry {
  const rng = mulberry32(seed);
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const sizes = new Float32Array(count);
  const scratch = new THREE.Color("#c3cdff");

  for (let i = 0; i < count; i += 1) {
    const r = BULGE_RADIUS + Math.pow(rng(), 0.4) * DISK_RADIUS * 1.15;
    const theta = rng() * Math.PI * 2;
    const phi = Math.acos(2 * rng() - 1);
    positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
    positions[i * 3 + 1] = r * Math.cos(phi);
    positions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
    const dim = 0.35 + rng() * 0.6;
    colors[i * 3] = scratch.r * dim;
    colors[i * 3 + 1] = scratch.g * dim;
    colors[i * 3 + 2] = scratch.b * dim;
    sizes[i] = 0.07 * (0.6 + rng() * 0.9);
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  geometry.setAttribute("aSize", new THREE.BufferAttribute(sizes, 1));
  return geometry;
}

function useGeometry(geometry: THREE.BufferGeometry) {
  useEffect(() => () => geometry.dispose(), [geometry]);
  return geometry;
}

export function useDiskGeometry(
  count: number,
  spreadScale: number,
  seed: number,
  size: number,
  enabled = true,
) {
  return useGeometry(
    useMemo(
      () =>
        enabled
          ? buildDiskStars(count, seed, { size, spreadScale })
          : new THREE.BufferGeometry(),
      [count, seed, size, spreadScale, enabled],
    ),
  );
}

export function useBarGeometry(count: number) {
  return useGeometry(useMemo(() => buildBarStars(count, 4101), [count]));
}

export function useBulgeGeometry(count: number, inner: boolean) {
  return useGeometry(
    useMemo(
      () => buildBulgeStars(count, inner ? 4201 : 4202, inner),
      [count, inner],
    ),
  );
}

export function useNebulaGeometry(count: number, enabled = true) {
  return useGeometry(
    useMemo(
      () => (enabled ? buildNebulae(count, 4301) : new THREE.BufferGeometry()),
      [count, enabled],
    ),
  );
}

export function useDustGeometry(count: number, enabled = true) {
  return useGeometry(
    useMemo(
      () =>
        enabled ? buildDustLanes(count, 4401) : new THREE.BufferGeometry(),
      [count, enabled],
    ),
  );
}

export function useHaloGeometry(count: number) {
  return useGeometry(useMemo(() => buildHaloStars(count, 4501), [count]));
}
