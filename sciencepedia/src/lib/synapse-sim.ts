/**
 * Mô phỏng synapse thuần (không phụ thuộc three.js) — mọi vị trí hạt,
 * mốc giai đoạn và đường cong hoạt hình của cảnh 3D
 * `components/micro-world/synapse-scene.tsx` đều suy từ đây để test
 * được độc lập và chạy giống hệt nhau mỗi lần (hạt giống cố định).
 *
 * Tiến trình `p` chạy 0 → 1 qua 5 giai đoạn, mỗi giai đoạn 0,2:
 *  1. Điện thế hoạt động chạy dọc sợi trục tới đầu tận cùng.
 *  2. Kênh Ca²⁺ phụ thuộc điện thế mở, Ca²⁺ tràn vào, túi chứa
 *     chất dẫn truyền tiến về vùng hoạt động (active zone).
 *  3. Túi hợp nhất với màng, chất dẫn truyền phóng vào khe và
 *     khuếch tán qua khe synapse.
 *  4. Phân tử gắn thụ thể sau synapse, kênh ion mở, ion tràn vào.
 *  5. Điện thế sau synapse (graded potential) dâng lên; chỉ khi
 *     vượt ngưỡng mới phát sinh điện thế hoạt động mới lan đi.
 *
 * Toạ độ cảnh: khe synapse là mặt phẳng x = 0; đầu tận cùng trước
 * synapse ở phía x âm, đầu gai sau synapse ở phía x dương. Khe
 * rộng 1,1 đơn vị cảnh — phóng đại mạnh so với thật (20–40 nm so
 * với đầu tận cùng ~1 µm) để nhìn thấy khuếch tán; giao diện ghi
 * rõ điều này.
 */

export const clamp = (v: number, a: number, b: number) =>
  Math.max(a, Math.min(b, v));
export const seg = (t: number, a: number, b: number) =>
  clamp((t - a) / (b - a), 0, 1);
export const ease = (x: number) => x * x * (3 - 2 * x);
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/** RNG xác định (mulberry32) — cùng hạt giống, cùng cảnh. */
export function mulberry32(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export type Vec3 = [number, number, number];

/** Tâm + bán trục ellipsoid đầu tận cùng trước synapse. */
export const BOUTON = { center: [-2.7, 0.35, 0] as Vec3, radii: [2.15, 2.0, 2.0] as Vec3 };
/** Tâm + bán trục ellipsoid đầu gai sau synapse. */
export const SPINE = { center: [2.55, -0.25, 0] as Vec3, radii: [2.0, 1.95, 1.95] as Vec3 };
/** Mặt màng trước synapse tại vùng hoạt động (x) và mặt sau synapse. */
export const PRE_FACE_X = BOUTON.center[0] + BOUTON.radii[0]; // -0.55
export const POST_FACE_X = SPINE.center[0] - SPINE.radii[0]; // 0.55
export const CLEFT_WIDTH = POST_FACE_X - PRE_FACE_X; // 1.1 đơn vị cảnh

export function stageOf(p: number): number {
  return Math.min(4, Math.floor(clamp(p, 0, 0.9999) * 5));
}

/** Giai đoạn 1: vị trí xung dọc sợi trục, t = 0 ở xa → 1 chạm đầu tận cùng. */
export function impulseAxonT(p: number): number {
  return ease(seg(p, 0.01, 0.19));
}
export function impulseAxonGlow(p: number): number {
  return seg(p, 0, 0.03) * (1 - seg(p, 0.19, 0.24));
}

/** Giai đoạn 2: kênh Ca²⁺ mở (0→1) và mức Ca²⁺ đã vào trong đầu tận cùng. */
export function calciumChannelOpen(p: number): number {
  return ease(seg(p, 0.2, 0.26)) * (1 - seg(p, 0.36, 0.44));
}
export function calciumEntry(p: number): number {
  return ease(seg(p, 0.22, 0.38));
}

/** Số túi chứa sẽ hợp nhất (nhóm "sẵn sàng phóng") và tổng số túi. */
export const DOCKED_VESICLES = 8;
export const TOTAL_VESICLES = 30;

/** Giai đoạn 2→3: túi i tiến về màng (dock) rồi hợp nhất (fuse). */
export function vesicleDock(p: number, i: number): number {
  if (i >= DOCKED_VESICLES) return 0;
  return ease(seg(p, 0.21 + i * 0.008, 0.38));
}
export function vesicleFuse(p: number, i: number): number {
  if (i >= DOCKED_VESICLES) return 0;
  return ease(seg(p, 0.4 + i * 0.012, 0.47 + i * 0.012));
}

/** Giai đoạn 3: mức phóng chất dẫn truyền vào khe. */
export function releaseLevel(p: number): number {
  return ease(seg(p, 0.4, 0.55));
}
/** Giai đoạn 4: mức gắn thụ thể / kênh ion sau synapse mở. */
export function receptorActivation(p: number): number {
  return ease(seg(p, 0.62, 0.78)) * (1 - seg(p, 0.94, 1));
}
/** Giai đoạn 4→5: dòng ion qua thụ thể vào đầu gai. */
export function ionFlow(p: number): number {
  return ease(seg(p, 0.64, 0.8)) * (1 - seg(p, 0.92, 1));
}

/**
 * Giai đoạn 5: điện thế sau synapse dạng graded — dâng dần theo
 * lượng ion vào, đạt đỉnh rồi tắt dần. Đây KHÔNG phải điện thế
 * hoạt động: nó lan thụ động và suy giảm theo khoảng cách.
 */
export function gradedPotential(p: number): number {
  return ease(seg(p, 0.66, 0.88)) * (1 - seg(p, 0.96, 1) * 0.55);
}
/** Ngưỡng phát xung: graded potential phải vượt mức này. */
export const AP_THRESHOLD = 0.72;
/**
 * Điện thế hoạt động mới chỉ xuất hiện khi graded potential vượt
 * ngưỡng (~p = 0,86 trong mô phỏng này) rồi lan dọc đuôi gai.
 * Trả về t dọc đuôi gai 0→1, hoặc -1 khi chưa phát xung.
 */
export function actionPotentialT(p: number): number {
  if (gradedPotential(p) < AP_THRESHOLD && p < 0.86) return -1;
  return ease(seg(p, 0.86, 0.995));
}

/* ------------------------------------------------------------------ */
/* Hạt giống hạt — sinh một lần, xác định                            */
/* ------------------------------------------------------------------ */

export interface VesicleSeed {
  home: Vec3;
  dock: Vec3;
  radius: number;
  phase: number;
}

export function vesicleSeeds(): VesicleSeed[] {
  const rand = mulberry32(20261218);
  const seeds: VesicleSeed[] = [];
  for (let i = 0; i < TOTAL_VESICLES; i++) {
    // Vị trí nhà: rải trong lòng đầu tận cùng, chừa vùng hoạt động.
    let home: Vec3 = [0, 0, 0];
    for (let tries = 0; tries < 40; tries++) {
      const v: Vec3 = [
        BOUTON.center[0] + (rand() * 2 - 1) * BOUTON.radii[0] * 0.78,
        BOUTON.center[1] + (rand() * 2 - 1) * BOUTON.radii[1] * 0.78,
        BOUTON.center[2] + (rand() * 2 - 1) * BOUTON.radii[2] * 0.78,
      ];
      const d =
        ((v[0] - BOUTON.center[0]) / BOUTON.radii[0]) ** 2 +
        ((v[1] - BOUTON.center[1]) / BOUTON.radii[1]) ** 2 +
        ((v[2] - BOUTON.center[2]) / BOUTON.radii[2]) ** 2;
      home = v;
      if (d < 0.62) break;
    }
    // Điểm neo vùng hoạt động: đĩa trên mặt màng trước synapse.
    const angle = (i / DOCKED_VESICLES) * Math.PI * 2 + 0.4;
    const ring = i === 0 ? 0 : 0.78;
    const dock: Vec3 = [
      PRE_FACE_X - 0.3,
      0.05 + Math.cos(angle) * ring,
      Math.sin(angle) * ring,
    ];
    seeds.push({
      home,
      dock,
      radius: 0.21 + rand() * 0.07,
      phase: rand() * Math.PI * 2,
    });
  }
  return seeds;
}

export interface ReceptorSeed {
  pos: Vec3;
  tilt: number;
  phase: number;
}

export const TOTAL_RECEPTORS = 30;

export function receptorSeeds(): ReceptorSeed[] {
  const rand = mulberry32(99173);
  const seeds: ReceptorSeed[] = [];
  for (let i = 0; i < TOTAL_RECEPTORS; i++) {
    // Đĩa thụ thể trên mặt màng sau synapse, mật độ cao ở tâm.
    const r = 1.18 * Math.sqrt(rand());
    const a = rand() * Math.PI * 2;
    seeds.push({
      pos: [POST_FACE_X + 0.06, -0.05 + Math.cos(a) * r, Math.sin(a) * r],
      tilt: (rand() - 0.5) * 0.5,
      phase: rand() * Math.PI * 2,
    });
  }
  return seeds;
}

export interface ChannelSeed {
  pos: Vec3;
  phase: number;
}

export const TOTAL_CHANNELS = 12;

export function channelSeeds(): ChannelSeed[] {
  const rand = mulberry32(5177);
  const seeds: ChannelSeed[] = [];
  for (let i = 0; i < TOTAL_CHANNELS; i++) {
    const r = 0.45 + rand() * 0.95;
    const a = rand() * Math.PI * 2;
    seeds.push({
      pos: [PRE_FACE_X - 0.04, 0.05 + Math.cos(a) * r, Math.sin(a) * r],
      phase: rand() * Math.PI * 2,
    });
  }
  return seeds;
}

export interface ParticleSeed {
  /** Túi/thụ thể liên kết (chỉ số) để hạt sinh ra và gắn vào đúng chỗ. */
  anchor: number;
  delay: number;
  wander: Vec3;
  phase: number;
  size: number;
}

export function particleSeeds(count: number, anchors: number, seed: number): ParticleSeed[] {
  const rand = mulberry32(seed);
  return Array.from({ length: count }, (_, i) => ({
    anchor: i % anchors,
    delay: rand(),
    wander: [rand() * 2 - 1, rand() * 2 - 1, rand() * 2 - 1],
    phase: rand() * Math.PI * 2,
    size: 0.75 + rand() * 0.6,
  }));
}

/**
 * Vị trí một phân tử chất dẫn truyền tại tiến trình p.
 * Sinh ra ở điểm hợp nhất của túi `anchor`, khuếch tán qua khe
 * (giai đoạn 3, kèm dao động nhiệt), gắn vào thụ thể `anchor`
 * (giai đoạn 4), rồi rời thụ thể và bị tái hấp thu về phía trước
 * synapse (cuối giai đoạn 5). Trả về [x, y, z, scale] — scale 0
 * nghĩa là chưa phóng / đã biến mất.
 */
export function neurotransmitterAt(
  seed: ParticleSeed,
  p: number,
  dockPoints: Vec3[],
  receptorPoints: Vec3[],
  time: number,
): [number, number, number, number] {
  const from = dockPoints[seed.anchor % dockPoints.length];
  const to = receptorPoints[seed.anchor % receptorPoints.length];
  const release = seg(p, 0.4 + seed.delay * 0.07, 0.46 + seed.delay * 0.07);
  if (release <= 0) return [from[0], from[1], from[2], 0];

  // Khuếch tán: tiến về phía màng sau synapse nhưng lệch ngẫu nhiên.
  const diffuse = ease(seg(p, 0.42 + seed.delay * 0.08, 0.62 + seed.delay * 0.05));
  const bind = ease(seg(p, 0.62 + seed.delay * 0.1, 0.76 + seed.delay * 0.06));
  const reuptake = ease(seg(p, 0.9 + seed.delay * 0.04, 0.995));

  const wobble = (1 - bind) * 0.16;
  const wx = Math.sin(time * 2.1 + seed.phase) * wobble;
  const wy = Math.sin(time * 1.7 + seed.phase * 1.3) * wobble;
  const wz = Math.cos(time * 1.9 + seed.phase * 0.7) * wobble;

  const midX = lerp(from[0] + 0.25, to[0] - 0.42, diffuse);
  const midY = lerp(from[1], to[1] + seed.wander[1] * 0.55, diffuse);
  const midZ = lerp(from[2], to[2] + seed.wander[2] * 0.55, diffuse);

  let x = lerp(midX, to[0] - 0.16, bind) + wx;
  let y = lerp(midY, to[1], bind) + wy;
  let z = lerp(midZ, to[2], bind) + wz;

  // Tái hấp thu: rời thụ thể, trôi ngược về màng trước synapse rồi tắt.
  x = lerp(x, PRE_FACE_X - 0.1, reuptake);
  y = lerp(y, from[1], reuptake);
  z = lerp(z, from[2], reuptake);

  const scale = release * (1 - seg(reuptake, 0.75, 1)) * seed.size;
  return [x, y, z, scale];
}

/** Vị trí ion Ca²⁺: ngoài đầu tận cùng → qua kênh → tản vào trong. */
export function calciumAt(
  seed: ParticleSeed,
  p: number,
  channelPoints: Vec3[],
  time: number,
): [number, number, number, number] {
  const ch = channelPoints[seed.anchor % channelPoints.length];
  const enter = ease(seg(p, 0.22 + seed.delay * 0.1, 0.36 + seed.delay * 0.08));
  const spread = ease(seg(p, 0.36, 0.55));
  const fade = 1 - seg(p, 0.62, 0.8);
  const outside: Vec3 = [
    ch[0] + 0.55 + seed.wander[0] * 0.3,
    ch[1] + seed.wander[1] * 0.45,
    ch[2] + seed.wander[2] * 0.45,
  ];
  const inside: Vec3 = [
    ch[0] - 0.35 - spread * 0.7,
    ch[1] + seed.wander[1] * (0.15 + spread * 0.5),
    ch[2] + seed.wander[2] * (0.15 + spread * 0.5),
  ];
  const wob = 0.05;
  return [
    lerp(outside[0], inside[0], enter) + Math.sin(time * 2.4 + seed.phase) * wob,
    lerp(outside[1], inside[1], enter) + Math.cos(time * 2.0 + seed.phase) * wob,
    lerp(outside[2], inside[2], enter) + Math.sin(time * 1.8 + seed.phase * 1.4) * wob,
    // Trước khi kênh mở, Ca²⁺ vẫn hiện diện mờ ở dịch ngoại bào.
    seed.size * (0.45 + 0.55 * enter) * Math.max(fade, 0.001),
  ];
}

/** Vị trí ion sau synapse: qua thụ thể vào đầu gai, tản dần. */
export function postsynapticIonAt(
  seed: ParticleSeed,
  p: number,
  receptorPoints: Vec3[],
  time: number,
): [number, number, number, number] {
  const rec = receptorPoints[seed.anchor % receptorPoints.length];
  const flow = seg(p, 0.64 + seed.delay * 0.12, 0.8 + seed.delay * 0.08);
  if (flow <= 0) return [rec[0], rec[1], rec[2], 0];
  const t = ease(flow);
  const depth = t * (0.9 + seed.delay * 0.9);
  return [
    rec[0] + depth + Math.sin(time * 2.2 + seed.phase) * 0.04,
    lerp(rec[1], SPINE.center[1] + seed.wander[1] * 0.8, t * 0.7),
    lerp(rec[2], SPINE.center[2] + seed.wander[2] * 0.8, t * 0.7),
    seed.size * (1 - seg(p, 0.93, 1)),
  ];
}

/** Góc máy gợi ý theo giai đoạn (vị trí camera + điểm ngắm). */
export const STAGE_CAMERAS: Array<{ position: Vec3; target: Vec3 }> = [
  { position: [-6.5, 3.4, 10.5], target: [-3.4, 0.8, 0] }, // dọc sợi trục
  { position: [1.8, 2.2, 9.2], target: [-1.7, 0.2, 0] }, // đầu tận cùng + kênh Ca
  { position: [0.6, 1.4, 7.6], target: [0, 0, 0] }, // khe synapse cận
  { position: [2.4, 1.6, 8.4], target: [0.9, -0.1, 0] }, // thụ thể sau synapse
  { position: [3.4, 2.6, 11.5], target: [1.6, -0.4, 0] }, // đầu gai + đuôi gai
];
export const HOME_CAMERA = { position: [0.4, 2.4, 12.6] as Vec3, target: [-0.3, 0, 0] as Vec3 };
