/**
 * Trình bày dùng chung cho mọi mô hình Thế giới vi mô (đợt nâng cấp
 * hình ảnh 2026-12-18, nhóm A — lõi render dùng chung): kiểu chuyển
 * động nhẹ, ngân sách hạt môi trường và luật "lành mạnh hoá" vật liệu
 * GLB. Thuần tuý, không import three/React, để test khoá các bất biến
 * (biên độ chuyển động, kẹp roughness/metalness, số hạt) mà không cần
 * trình duyệt.
 *
 * CÁCH NHÓM C / TRANG MÔ HÌNH DÙNG (không sửa registry ở nhóm A):
 * `ModelScene` nhận prop tuỳ chọn `presentation?: ModelPresentation`.
 * Mọi trường đều tuỳ chọn và có mặc định an toàn, nên trang chưa khai
 * gì vẫn nhận đủ ánh sáng/môi trường/nền/hạt và chuyển động "thở" nhẹ:
 *
 * - `motion: "brownian"` — phân tử + vi sinh vật (trôi Brown trong
 *   dịch): lệch vị trí/xoay nhỏ theo nhiều tần số không cộng hưởng.
 * - `motion: "breathing"` (mặc định) — tế bào/bào quan/thực vật: co
 *   giãn thể tích rất nhẹ như màng sống, chu kỳ ~11 giây.
 * - `motion: "still"` — mô hình cần đứng yên tuyệt đối để đọc cấu trúc.
 * - `accent: "#rrggbb"` — màu quầng sáng nền + viền rim; mặc định xanh
 *   lạnh. Lấy từ `color` sẵn có của registry hub là đủ.
 * - `envIntensity` — cường độ phản xạ môi trường (mặc định 0,35);
 *   hạ xuống ~0,2 cho mô hình đã sáng sẵn, nâng ~0,5 cho mô hình tối.
 *
 * Chuyển động chỉ chạy khi tự xoay đang bật (tín hiệu đã gộp
 * reduced-motion/Save-Data + lựa chọn tay ở `useAutoRotate`) và dừng
 * khi một phần đang được chọn để ngắm cấu trúc ổn định.
 */

export type ModelMotionKind = "breathing" | "brownian" | "still";

export type ModelPresentation = {
  motion?: ModelMotionKind;
  accent?: string;
  envIntensity?: number;
};

export const DEFAULT_ACCENT = "#5aa8ff";
export const DEFAULT_ENV_INTENSITY = 0.35;

export function resolveMotion(
  presentation?: ModelPresentation,
): ModelMotionKind {
  return presentation?.motion ?? "breathing";
}

export function resolveAccent(presentation?: ModelPresentation): string {
  return presentation?.accent ?? DEFAULT_ACCENT;
}

export function resolveEnvIntensity(
  presentation?: ModelPresentation,
): number {
  const v = presentation?.envIntensity;
  if (v === undefined || !Number.isFinite(v)) return DEFAULT_ENV_INTENSITY;
  return Math.min(0.8, Math.max(0, v));
}

/* ------------------------------------------------------------------ */
/* Vật liệu: lành mạnh hoá PBR mà không phá diện mạo mô hình nguồn     */
/* ------------------------------------------------------------------ */

export type MaterialSanityInput = {
  roughness: number;
  metalness: number;
  transparent: boolean;
  /** Có roughnessMap/metalnessMap: hệ số vô hướng nhân với texel nên
   *  chỉ kẹp nhẹ, không ghi đè ý đồ tác giả mô hình. */
  hasRoughnessMap?: boolean;
  hasMetalnessMap?: boolean;
  /** clearcoat/sheen tác giả đã khai (KHR_materials_clearcoat…):
   *  giữ nguyên nếu đã có, chỉ bổ sung mức tối thiểu khi bằng 0. */
  authoredClearcoat?: number;
  authoredSheen?: number;
};

export type MaterialSanity = {
  roughness: number;
  metalness: number;
  envMapIntensity: number;
  sheen: number;
  sheenRoughness: number;
  clearcoat: number;
  clearcoatRoughness: number;
};

const clamp = (v: number, lo: number, hi: number) =>
  Math.min(hi, Math.max(lo, Number.isFinite(v) ? v : lo));

/**
 * GLB schematic thường xuất roughness 0 hoặc 1 và metalness tuỳ tiện:
 * 0 cho vẻ nhựa bóng gương, 1 cho vẻ phấn chết, metalness cao cho vẻ
 * crom — cả ba đều sai với vật chất sinh học ướt. Kẹp về khoảng màng
 * sống (roughness 0,34–0,92; metalness tối đa 0,45 để giữ gợi ý kim
 * loại của cofactor/heme mà không thành gương), cộng sheen + clearcoat
 * rất nhẹ cho cảm giác xuyên sáng bề mặt. Màu/vertex-color/texture/
 * độ mờ giữ nguyên tuyệt đối ở `material-enhance.ts` — mô hình
 * schematic vẫn đọc là schematic, chỉ được chiếu sáng tử tế hơn.
 */
export function materialSanity(input: MaterialSanityInput): MaterialSanity {
  const roughness = input.hasRoughnessMap
    ? clamp(input.roughness, 0.6, 1)
    : clamp(input.roughness, 0.34, 0.92);
  const metalness = input.hasMetalnessMap
    ? clamp(input.metalness, 0, 0.6)
    : clamp(input.metalness, 0, 0.45);
  const sheenFloor = input.transparent ? 0.18 : 0.38;
  const clearcoatFloor = input.transparent ? 0.06 : 0.14;
  return {
    roughness,
    metalness,
    envMapIntensity: 0.7,
    sheen: Math.max(clamp(input.authoredSheen ?? 0, 0, 1), sheenFloor),
    sheenRoughness: 0.6,
    clearcoat: Math.max(
      clamp(input.authoredClearcoat ?? 0, 0, 1),
      clearcoatFloor,
    ),
    clearcoatRoughness: 0.55,
  };
}

/* ------------------------------------------------------------------ */
/* Chuyển động nhẹ có ý nghĩa khoa học                                  */
/* ------------------------------------------------------------------ */

export type MotionTransform = {
  scale: number;
  offset: [number, number, number];
  rotation: [number, number, number];
};

export const IDENTITY_MOTION: MotionTransform = {
  scale: 1,
  offset: [0, 0, 0],
  rotation: [0, 0, 0],
};

/** Biên độ tối đa cho phép — test khoá để chuyển động không bao giờ
 *  thành trang trí gây rối hay cắt mép khung (khung khớp có lề 12%). */
export const MOTION_LIMITS = {
  breathingScale: 0.0045,
  breathingDrift: 0.015,
  brownianOffset: 0.05,
  brownianRotation: 0.014,
} as const;

/**
 * Biến đổi tại thời điểm `t` giây (thời gian tích luỹ khi chuyển động
 * đang bật). `envelope` 0–1 cho phép mờ dần vào/ra khi bật/tắt tự
 * xoay hoặc chọn phần, thay vì nhảy cỡ.
 */
export function motionTransform(
  kind: ModelMotionKind,
  t: number,
  envelope = 1,
): MotionTransform {
  const e = clamp(envelope, 0, 1);
  if (kind === "still" || e === 0) return IDENTITY_MOTION;
  if (kind === "breathing") {
    // Co giãn thể tích chu kỳ ~11,4s + trôi dọc chậm hơn: màng tế bào
    // sống không bao giờ đứng yên tuyệt đối, nhưng biên độ 0,45% chỉ
    // đọc được ở viền sáng, không làm lệch nhãn/điểm bấm.
    return {
      scale: 1 + MOTION_LIMITS.breathingScale * e * Math.sin(t * 0.55),
      offset: [0, MOTION_LIMITS.breathingDrift * e * Math.sin(t * 0.4 + 1.3), 0],
      rotation: [0, 0, 0],
    };
  }
  // Brown: tổng các sin tần số không cộng hưởng — quỹ đạo không lặp
  // chu kỳ ngắn, đúng tính ngẫu nhiên của va chạm phân tử dung môi.
  const a = MOTION_LIMITS.brownianOffset * e;
  const r = MOTION_LIMITS.brownianRotation * e;
  return {
    scale: 1,
    offset: [
      a * (0.62 * Math.sin(t * 0.9) + 0.38 * Math.sin(t * 1.73 + 2.1)),
      a * (0.62 * Math.sin(t * 0.77 + 1.2) + 0.38 * Math.sin(t * 1.41 + 0.4)),
      a * (0.62 * Math.sin(t * 0.83 + 3.0) + 0.38 * Math.sin(t * 1.97 + 1.1)),
    ],
    rotation: [
      r * Math.sin(t * 0.61 + 0.7),
      r * Math.sin(t * 0.53 + 2.4),
      r * Math.sin(t * 0.71 + 4.0),
    ],
  };
}

/* ------------------------------------------------------------------ */
/* Hạt môi trường: "dịch" quanh mô hình, ngân sách cố định             */
/* ------------------------------------------------------------------ */

/**
 * Số hạt theo bề mặt. Trang chi tiết: 1 draw call, 420 điểm (máy yếu
 * 160). Thẻ hub: nhiều canvas cùng lúc nên chỉ 72 điểm và máy yếu tắt
 * hẳn — ảnh tĩnh + tự xoay đã đủ sống ở cỡ thẻ.
 */
export const PARTICLE_BUDGET = {
  detail: { full: 420, lowPower: 160 },
  card: { full: 72, lowPower: 0 },
} as const;

export function particleCount(
  surface: keyof typeof PARTICLE_BUDGET,
  lowPower: boolean,
): number {
  const budget = PARTICLE_BUDGET[surface];
  return lowPower ? budget.lowPower : budget.full;
}

/** PRNG xác định (mulberry32) — cùng seed cho cùng đám hạt ở mọi lần
 *  nạp, không nhấp nháy khác nhau giữa các lần vào trang. */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const PARTICLE_PALETTE: [number, number, number][] = [
  [0.45, 0.62, 1.0], // xanh lạnh
  [0.4, 0.85, 0.8], // teal dịch tế bào
  [1.0, 0.8, 0.55], // ấm nhẹ, ít
];

/**
 * Vị trí + màu hạt trong vỏ cầu rỗng quanh mô hình (bán kính mô hình
 * chuẩn hoá ~4 nên vỏ 8,5–19 không bao giờ cắt vào bề mặt, chỉ tạo
 * chiều sâu thị sai khi xoay/zoom). Trục Y nén 0,62 để đám hạt đọc
 * như lớp dịch quanh tiêu bản thay vì cầu sao.
 */
export function ambientParticles(
  count: number,
  seed = 20261218,
): { positions: Float32Array; colors: Float32Array } {
  const rand = mulberry32(seed);
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const theta = rand() * Math.PI * 2;
    const cosPhi = rand() * 2 - 1;
    const sinPhi = Math.sqrt(Math.max(0, 1 - cosPhi * cosPhi));
    const radius = 8.5 + rand() * 10.5;
    positions[i * 3] = radius * sinPhi * Math.cos(theta);
    positions[i * 3 + 1] = radius * cosPhi * 0.62;
    positions[i * 3 + 2] = radius * sinPhi * Math.sin(theta);
    const pick = rand();
    const base =
      pick < 0.55
        ? PARTICLE_PALETTE[0]
        : pick < 0.88
          ? PARTICLE_PALETTE[1]
          : PARTICLE_PALETTE[2];
    const dim = 0.35 + rand() * 0.65;
    colors[i * 3] = base[0] * dim;
    colors[i * 3 + 1] = base[1] * dim;
    colors[i * 3 + 2] = base[2] * dim;
  }
  return { positions, colors };
}
