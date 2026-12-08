import { MathUtils } from "three";

import {
  SYSTEM_LAYER,
  type AnatomyLayer,
  type SystemId,
} from "@/lib/human-atlas/anatomy";
import type { AtlasViewDef } from "@/lib/human-atlas/views";

/**
 * Hằng số khung hình + hệ bề mặt mô của cảnh giải phẫu — tách khỏi
 * `anatomy-scene.tsx` (audit M4: file cảnh 2.948 dòng khó rà soát).
 * Mọi thứ ở đây là dữ liệu/hàm thuần: bảng mờ theo lớp, các định nghĩa
 * bề mặt (GLSL + thông số) theo từng loại mô, trục chính của đám đỉnh
 * và sàn khoảng cách camera. Cảnh chính nhập lại nguyên vẹn — hành vi
 * không đổi một chút nào.
 */

/** Độ đục lượt bóng mờ khi "Hiện giải phẫu xung quanh" ở chế độ Xuyên thấu (xem `ghostFade`). */
export const SURROUND_FADE = 0.3;
/**
 * ## Kiểu atlas: mờ theo lớp, không mờ đều (2026-10-23)
 *
 * Chủ sản phẩm: xem thận mà cột sống, xương chậu trong suốt như phim X-quang thì
 * mất cảm giác thận nằm ở đâu. Atlas tham chiếu giữ xương ĐẶC; chỉ chỗ một lớp
 * che cấu trúc đang học mới mờ, và mờ theo loại mô — xương còn 45% (vẫn đọc ra
 * xương sườn nằm trước thận), cơ 25%, mô mềm 10%. Không xuống 10% cho xương:
 * mất xương là mất mốc định hướng. Dùng cho cả hai đường: lớp ngoài khi chọn một
 * cấu trúc sâu (`applyLayers`) và bối cảnh che cấu trúc chính (lượt "cửa sổ").
 */
export const FADE_BY_LAYER: Record<AnatomyLayer, number> = {
  surface: 0.1,
  muscle: 0.25,
  skeleton: 0.45,
  organs: 0.1,
  vascular: 0.1,
  nervous: 0.1,
};
/**
 * Mờ theo HỆ: như lớp, trừ mô liên kết. Cân cơ thành bụng (bao cơ thẳng, cân cơ chéo) là
 * những tấm mỏng phủ cả bụng, màu trắng bạc bóng; ở 25% của lớp cơ chúng thành một màn
 * trắng che thận ở "Hiện giải phẫu xung quanh" (chụp thử 2026-10-23) → 12%.
 */
/**
 * "Bán trong suốt" (`SceneState.look`, 2026-10-23): cùng luật — chỉ lớp CHE cấu trúc đang xem
 * mới mờ — nhưng mờ 40–60% thay vì 10–45%, để thấy lớp ngoài nằm thế nào so với lớp trong (cơ
 * thành bụng trước thận) mà vẫn nhìn xuyên qua. Mô liên kết 30% (tấm trắng bạc, xem dưới). Đi
 * kèm MỘT lớp cửa sổ thay vì hai: hai lớp 50% chồng nhau đã 75%, gần như đặc.
 */
export const FADE_SEMI: Record<AnatomyLayer, number> = {
  surface: 0.4,
  muscle: 0.5,
  skeleton: 0.6,
  organs: 0.45,
  vascular: 0.5,
  nervous: 0.5,
};
export const fadeOf = (system: SystemId, semi = false) =>
  system === "connective" ? (semi ? 0.3 : 0.12) : (semi ? FADE_SEMI : FADE_BY_LAYER)[SYSTEM_LAYER[system]];
/**
 * Cạnh nhỏ nhất (mét) của khung camera quanh vùng chọn: một đốt sống chỉ 3–4 cm, khung
 * sát nó thì bóng mờ xung quanh chỉ là một mảng cơ, không nói được đốt nằm ở đâu.
 * 0,4 m ≈ bề ngang thân.
 */
export const SURROUND_MIN_SIZE = 0.4;
/** Sàn zoom (m): trần phóng to của OrbitControls, cũng là sàn khung góc nhìn theo hệ. */
export const MIN_DISTANCE = 0.07;
/** Lát `section` (~1,5 cm bề ngang): sàn chung chỉ cho nó ~⅓ khung. */
export const SECTION_MIN_DISTANCE = 0.03;
export const minDistanceFor = (def: AtlasViewDef | null | undefined) => (def?.band?.section ? SECTION_MIN_DISTANCE : MIN_DISTANCE);

export const SCENE_BACKGROUND = { light: "#eef0f1", dark: "#05070a" } as const;

/*
 * ## Bề mặt mô theo lối atlas (2026-09-30)
 *
 * Chủ sản phẩm so với Human Anatomy Atlas (chỉ tham chiếu, không lấy hình):
 * phổi ở đó hồng cá hồi, lốm đốm, bóng ướt; xương xám be có hạt và lỗ xốp; sụn
 * xanh xám hơi bóng; dây chằng xám lam có thớ. Mesh BodyParts3D/Z-Anatomy vẽ
 * một màu trơn nên trông như nhựa. Mesh không có UV → vân dựng bằng nhiễu 3D theo
 * toạ độ mô (mét). Chỉ đổi màu và độ nhám — không bump, không texture tải thêm.
 * Mỗi đoạn GLSL phải khai báo `tissueFine` (dùng để nhám không đều).
 */
export const TISSUE_NOISE = `
float tissueHash(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float tissueNoise(vec3 x) {
  vec3 i = floor(x); vec3 f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(mix(tissueHash(i), tissueHash(i + vec3(1, 0, 0)), f.x), mix(tissueHash(i + vec3(0, 1, 0)), tissueHash(i + vec3(1, 1, 0)), f.x), f.y),
    mix(mix(tissueHash(i + vec3(0, 0, 1)), tissueHash(i + vec3(1, 0, 1)), f.x), mix(tissueHash(i + vec3(0, 1, 1)), tissueHash(i + vec3(1, 1, 1)), f.x), f.y),
    f.z);
}
vec3 tissueHash3(vec3 p) {
  return fract(sin(vec3(dot(p, vec3(127.1, 311.7, 74.7)), dot(p, vec3(269.5, 183.3, 246.1)), dot(p, vec3(113.5, 271.9, 124.6)))) * 43758.5453);
}
// Khoảng cách tới lỗ gần nhất (nhiễu tế bào): lỗ TRÒN, thưa — ngưỡng trên nhiễu giá trị cho vệt gạch chữ nhật.
float tissueCell(vec3 x) {
  vec3 i = floor(x);
  vec3 f = fract(x);
  float d = 1.0;
  for (int a = -1; a <= 1; a++)
    for (int b = -1; b <= 1; b++)
      for (int c = -1; c <= 1; c++) {
        vec3 g = vec3(float(a), float(b), float(c));
        vec3 h = tissueHash3(i + g);
        if (h.x > 0.3) continue;
        d = min(d, length(g + 0.15 + 0.7 * h - f) * (0.65 + 0.7 * h.y));
      }
  return d;
}
// Thớ cơ theo một toạ độ ngang + toạ độ dọc: -1 kẽ thớ … 1 sống thớ (xem \`MUSCLE\`).
// Thớ nhỏ hơn ~2 điểm ảnh thì về giá trị trung bình (0): khỏi lấp lánh khi xoay.
float tissueMuscleGrain(float across, float len) {
  float fiberAA = 1.0 - smoothstep(0.35, 0.9, fwidth(across * 600.0));
  float bundleAA = 1.0 - smoothstep(0.35, 0.9, fwidth(across * 95.0));
  float fiber = tissueNoise(vec3(across * 600.0, len * 1.5, 6.1)) * 0.75 + tissueNoise(vec3(across * 1300.0, len * 3.0, 1.7)) * 0.25;
  float striate = mix(0.5, smoothstep(0.28, 0.66, fiber), fiberAA);
  float band = mix(0.5, smoothstep(0.15, 0.85, tissueNoise(vec3(across * 95.0, len * 1.5, 1.3))), bundleAA);
  return (striate * 0.85 + band * 0.15) * 2.0 - 1.0;
}
`;
export type Surface = {
  /** Lớp phủ bóng (clearcoat) — mô ướt/sụn; không có thì giữ MeshStandardMaterial. */
  coat?: { clearcoat: number; clearcoatRoughness: number };
  /** GLSL chèn sau `color_fragment`: đổi `diffuseColor`, khai báo `tissueFine`. */
  glsl: string;
  /** Hệ số nhân `roughnessFactor`, theo `tissueFine`. */
  rough: string;
  /** Cần trục dài của mảnh (`vTissueAxis`: xyz trục, w độ thon dài) — vân dọc. */
  axis?: boolean;
  /** GLSL chèn SAU khi có pháp tuyến (`normal`), trước khi chiếu sáng: đổi `diffuseColor` theo độ cong. */
  lit?: string;
  /** Hệ số nhân ánh sáng gián tiếp khuếch tán (môi trường + đèn bán cầu) — mặt khuất tối hơn. */
  indirect?: string;
};
/**
 * Độ cong trên màn hình (1/m; lồi dương) từ đạo hàm pháp tuyến theo vị trí — khai báo
 * `tissueCurv`, `tissueCavity` (0–1, hốc). Dùng chung cho xương và cơ quan (xem `BONE`).
 */
const CURVATURE = `
vec3 cavDx = dFdx(vViewPosition);
vec3 cavDy = dFdy(vViewPosition);
float tissueCurv = -0.5 * (dot(dFdx(normal), cavDx) / max(dot(cavDx, cavDx), 1e-12) + dot(dFdy(normal), cavDy) / max(dot(cavDy, cavDy), 1e-12));
float tissueCavity = smoothstep(30.0, 170.0, -tissueCurv);
`;
/*
 * ## Xương kiểu minh hoạ atlas (2026-10-23)
 *
 * Chủ sản phẩm đưa ảnh mẫu "Các loại xương": vàng nâu ấm (bão hoà ~0,37), hốc và
 * kẽ nâu đậm, lỗ xốp thấy rõ, vân dọc thân xương dài, mép lồi sáng. Bản trước đo
 * ra bão hoà 0,10, tương phản p90/p10 1,4 (mẫu 2,0–3,2): trắng sữa, phẳng.
 *
 * - Lỗ xốp ~2,5 mm, sẫm NÂU (không xám); tắt dần khi một lỗ nhỏ hơn ~2 điểm ảnh
 *   (`fwidth`) — lỗ dưới điểm ảnh thành nhiễu lấp lánh khi xoay.
 * - Vân dọc: nhiễu kéo dài theo trục dài của hộp bao mảnh, chỉ ở xương thon dài.
 * - Hốc tối / mép sáng: độ cong tính trên màn hình từ đạo hàm pháp tuyến theo vị
 *   trí (đơn vị 1/m; lồi dương). Không cần nướng dữ liệu, chạy cả điện thoại. Lồi
 *   r ≈ 3 mm ≈ 330, hố r ≈ 5 mm ≈ −200. Pháp tuyến nội suy nên độ cong theo tam
 *   giác — ngưỡng để rộng cho khỏi lộ lưới.
 */
const BONE: Surface = {
  axis: true,
  glsl: `
float tissueCoarse = tissueNoise(vTissue * 30.0);
float tissueFine = tissueNoise(vTissue * 220.0 + 5.1);
vec3 tissueAlong = vTissueAxis.xyz * dot(vTissue, vTissueAxis.xyz);
float tissueStreakAA = 1.0 - smoothstep(0.35, 0.9, length(fwidth(vTissue * 260.0)));
float tissueStreak = tissueNoise((vTissue - tissueAlong) * 260.0 + tissueAlong * 9.0 + 2.7);
float tissuePoreAA = 1.0 - smoothstep(0.25, 0.6, length(fwidth(vTissue * 140.0)));
float tissuePore = (1.0 - smoothstep(0.08, 0.17, tissueCell(vTissue * 140.0))) * tissuePoreAA;
diffuseColor.rgb *= mix(0.7, 1.06, smoothstep(0.15, 0.9, tissueCoarse * 0.6 + tissueFine * 0.4));
diffuseColor.rgb *= mix(1.0, mix(0.8, 1.07, tissueStreak), vTissueAxis.w * tissueStreakAA);
diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.4, 0.31, 0.24), tissuePore * 0.75);
`,
  lit:
    CURVATURE +
    `
float tissueRidge = smoothstep(60.0, 420.0, tissueCurv);
diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.5, 0.37, 0.26), tissueCavity * 0.7);
diffuseColor.rgb = min(diffuseColor.rgb * (1.0 + 0.16 * tissueRidge) + 0.025 * tissueRidge, vec3(1.0));
`,
  // Đo 2026-10-23: màu đã khớp mẫu nhưng tương phản p90/p10 chỉ 1,2–1,5 (mẫu 2,0–3,2) —
  // fill gián tiếp (môi trường 0,36 + bán cầu) tô sáng đều mặt khuất. Chỉ hạ cho xương:
  // hạ chung thì cơ, sụn sẫm lại thành mảng đen trên thẻ (xem "Fill gián tiếp").
  indirect: "0.38 * (1.0 - 0.5 * tissueCavity)",
  rough: "0.88 + 0.24 * tissueFine",
};
/** Sụn: gần trơn, bóng nhẹ, loang rất khẽ. */
const CARTILAGE: Surface = {
  coat: { clearcoat: 0.3, clearcoatRoughness: 0.35 },
  glsl: `
float tissueFine = tissueNoise(vTissue * 120.0 + 2.3);
diffuseColor.rgb *= mix(0.9, 1.05, tissueNoise(vTissue * 40.0) * 0.6 + tissueFine * 0.4);
`,
  rough: "0.85 + 0.3 * tissueFine",
};
/*
 * ## Cơ quan và cơ (2026-10-23)
 *
 * Review: thận, gan, tim, ruột là một màu phẳng như nhựa; cơ không có thớ (3/10). Chỉ
 * nhiễu GIÁ TRỊ ở đây, không nhiễu tế bào 27 lần thử như lỗ xương: cơ và tạng phủ phần
 * lớn màn hình, tốc độ điện thoại chưa đo.
 *
 * - Cơ quan: bao tạng ướt bóng (clearcoat), loang lớn rất khẽ + hạt nhỏ, hốc tối theo độ
 *   cong (rốn thận, kẽ giữa các quai ruột, rãnh vành) và ánh sáng gián tiếp hạ nhẹ ở hốc.
 * - Cơ: thớ theo trục chính của mảnh (`principalAxis`), CHỈ ở cơ thon dài gấp ~2,6 lần bề
 *   ngang (cơ may, nhị đầu, thẳng bụng). Cơ hình quạt (ngực lớn, chéo bụng, hoành) có trục
 *   chính không phải hướng thớ — không vẽ thớ cho chúng còn hơn vẽ sai hướng.
 * - Theo ảnh HAA đùi trước (2026-10-26): trung vị màu đã khớp, lệch ở hai đuôi — kẽ thớ và
 *   mặt khuất xám nhạt (p10 bão hoà 0,58, mẫu 0,79), sống thớ không nhạt màu. Nên kẽ thớ đỏ
 *   thẫm, ánh sáng gián tiếp ngả đỏ, hốc tối theo độ cong. Đo giữa đùi: tương phản 1,68 → 2,0
 *   (mẫu 2,1), vân mảnh 6,1 → 13,5 (mẫu 11,7).
 * - KHÔNG vẽ chuyển tiếp sang gân ở hai đầu cơ: dữ liệu chỉ có 4 mảnh gân, đoán gân theo
 *   đầu hộp bao là tô gân lên chỗ bám thịt — một khẳng định giải phẫu sai ("trống hơn sai").
 */
const organ = (opts: { fine: number; coarse: number; mottle: number; cavity: number; coat?: number }): Surface => ({
  coat: { clearcoat: opts.coat ?? 0.45, clearcoatRoughness: 0.32 },
  glsl: `
float tissueCoarse = tissueNoise(vTissue * ${opts.coarse.toFixed(1)});
float tissueFine = tissueNoise(vTissue * ${opts.fine.toFixed(1)} + 4.7);
diffuseColor.rgb *= mix(${(1 - opts.mottle).toFixed(3)}, 1.05, smoothstep(0.1, 0.9, tissueCoarse * 0.65 + tissueFine * 0.35));
`,
  lit:
    CURVATURE +
    `
diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.55, 0.42, 0.42), tissueCavity * ${opts.cavity.toFixed(2)});
`,
  indirect: "0.8 * (1.0 - 0.4 * tissueCavity)",
  rough: "0.85 + 0.3 * tissueFine",
});
const MUSCLE: Surface = {
  axis: true,
  coat: { clearcoat: 0.2, clearcoatRoughness: 0.45 },
  glsl: `
float tissueFine = tissueNoise(vTissue * 160.0 + 3.3);
// Thớ theo toạ độ dọc trục chính × MỘT toạ độ ngang, không nhiễu 3D: cơ thon dần về gân
// thì mặt cơ đi xuyên các ô nhiễu theo chiều thứ ba, thớ đứt thành vệt ngắn. Ngang theo bề
// rộng ở mặt trước của cơ, theo bề dày ở mặt bên — trộn theo hướng nào đang trải rộng trên
// màn hình (như triplanar). Chỉ một hướng thì mặt bên ra vân vòng như thớ gỗ.
float tissueLen = dot(vTissue, vTissueAxis.xyz);
float tissueSide = dot(vTissue, vTissueWidth);
float tissueDepth = dot(vTissue, cross(vTissueAxis.xyz, vTissueWidth));
float tissueSideW = fwidth(tissueSide);
float tissueDepthW = fwidth(tissueDepth);
tissueSideW *= tissueSideW;
tissueDepthW *= tissueDepthW;
float tissueSideMix = smoothstep(0.25, 0.75, tissueSideW / (tissueSideW + tissueDepthW + 1e-14));
float tissueStrap = smoothstep(0.6, 1.0, vTissueAxis.w);
diffuseColor.rgb *= mix(0.92, 1.04, tissueFine);
float tissueGrain = clamp(mix(tissueMuscleGrain(tissueDepth, tissueLen), tissueMuscleGrain(tissueSide, tissueLen), tissueSideMix) * 1.3, -1.0, 1.0) * tissueStrap;
// Kẽ thớ đỏ thẫm (bớt lục/lam nhiều hơn đỏ: tối mà đậm màu hơn), sống thớ sáng và nhạt về hồng.
vec3 tissueBase = diffuseColor.rgb;
float tissueLum = dot(tissueBase, vec3(0.2126, 0.7152, 0.0722));
diffuseColor.rgb = mix(tissueBase, tissueBase * vec3(0.62, 0.2, 0.12), max(-tissueGrain, 0.0));
diffuseColor.rgb = mix(diffuseColor.rgb, mix(tissueBase, tissueLum * vec3(1.55, 1.12, 1.05), 0.28) * 1.1, max(tissueGrain, 0.0));
`,
  lit:
    CURVATURE +
    `
diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.55, 0.3, 0.26), tissueCavity * 0.75);
`,
  indirect: "vec3(0.85, 0.55, 0.5) * (1.0 - 0.4 * tissueCavity)",
  rough: "0.9 + 0.2 * tissueFine",
};
export const SURFACES: Record<string, Surface> = {
  muscular: MUSCLE,
  "respiratory.pharynx": MUSCLE,
  cardiac: organ({ fine: 150, coarse: 35, mottle: 0.12, cavity: 0.6, coat: 0.5 }),
  "urinary.kidney": organ({ fine: 170, coarse: 40, mottle: 0.12, cavity: 0.65, coat: 0.55 }),
  "urinary.bladder": organ({ fine: 150, coarse: 40, mottle: 0.1, cavity: 0.5 }),
  "digestive.liver": organ({ fine: 380, coarse: 45, mottle: 0.16, cavity: 0.55, coat: 0.55 }),
  "digestive.stomach": organ({ fine: 160, coarse: 30, mottle: 0.14, cavity: 0.6 }),
  "digestive.esophagus": organ({ fine: 160, coarse: 40, mottle: 0.12, cavity: 0.5 }),
  "digestive.small_intestine": organ({ fine: 170, coarse: 35, mottle: 0.12, cavity: 0.7 }),
  "digestive.large_intestine": organ({ fine: 170, coarse: 35, mottle: 0.14, cavity: 0.7 }),
  // Tuỵ, lách: tiểu thuỳ — loang mạnh hơn, ít bóng.
  "digestive.pancreas": organ({ fine: 260, coarse: 90, mottle: 0.22, cavity: 0.55, coat: 0.25 }),
  "lymphatic.spleen": organ({ fine: 200, coarse: 45, mottle: 0.14, cavity: 0.5, coat: 0.45 }),
  // Phổi: mảng ~1,5 cm, hạt ~5 mm, chấm sẫm thưa ~2 mm; màng phổi ướt bóng.
  "respiratory.lung": {
    coat: { clearcoat: 0.35, clearcoatRoughness: 0.38 },
    glsl: `
float tissueCoarse = tissueNoise(vTissue * 65.0);
float tissueFine = tissueNoise(vTissue * 210.0 + 7.3);
float tissueSpeck = smoothstep(0.8, 0.93, tissueNoise(vTissue * 520.0 + 3.1));
diffuseColor.rgb *= mix(0.72, 1.1, smoothstep(0.2, 0.85, tissueCoarse * 0.65 + tissueFine * 0.35));
diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.36, 0.2, 0.24), tissueSpeck * 0.6);
`,
    rough: "0.8 + 0.45 * tissueFine",
  },
  skeletal: BONE,
  "respiratory.concha": BONE,
  "skeletal.cartilage": CARTILAGE,
  "respiratory.cartilage": CARTILAGE,
  /*
   * Dây chằng/gân (mô liên kết), theo ảnh HAA chủ sản phẩm gửi (2026-10-26): xám
   * lam, thớ mảnh song song dày đặc chạy dọc dây chằng, vệt lam tím loang theo bó,
   * nếp gấp sẫm. Màu trung vị bản cũ đã khớp mẫu (đo p50 157–185 so với 135–184);
   * lệch ở VÂN: bản cũ hai lưới chéo trục toạ độ — trông như giấy trắng, tương phản
   * 1,4 (mẫu 1,9). Hướng thớ lấy trục dài hộp bao như cơ — đúng với dải chậu chày,
   * gân gót, mạc giữ gân (thớ ngang, hộp cũng ngang); màng gian cốt thớ thật chạy chéo.
   */
  connective: {
    axis: true,
    // Bóng satin, không bóng nước: clearcoat 0,45 phủ trắng cả mảng, nuốt vân.
    coat: { clearcoat: 0.25, clearcoatRoughness: 0.4 },
    glsl: `
float tissueFine = tissueNoise(vTissue * 150.0 + 4.2);
vec3 tissueAlong = vTissueAxis.xyz * dot(vTissue, vTissueAxis.xyz);
vec3 tissueAcross = vTissue - tissueAlong;
float tissueFiberAA = 1.0 - smoothstep(0.35, 0.9, length(fwidth(vTissue * 420.0)));
float tissueFiber = tissueNoise(tissueAcross * 420.0 + tissueAlong * 10.0 + 6.1);
float tissueBundle = tissueNoise(tissueAcross * 80.0 + tissueAlong * 3.0 + 2.9);
float tissueTint = smoothstep(0.45, 0.85, tissueNoise(tissueAcross * 40.0 + tissueAlong * 2.0 + 8.3));
diffuseColor.rgb *= mix(0.9, 1.04, tissueFine);
// Hai quãng thớ, nâng tương phản bằng smoothstep. KHÔNG lấy đỉnh |2n−1| cho nét mảnh:
// đỉnh của nhiễu giá trị bám cạnh ô lưới, lên hình thành chữ V (chụp thử 2026-10-26).
// Thớ dưới ~2 điểm ảnh thì thay bằng giá trị trung bình của nó: khỏi lấp lánh khi xoay.
float tissueThread = smoothstep(0.25, 0.75, tissueFiber * 0.65 + tissueNoise(tissueAcross * 1100.0 + tissueAlong * 20.0 + 1.7) * 0.35);
diffuseColor.rgb *= mix(0.68, 1.08, smoothstep(0.2, 0.8, tissueBundle));
diffuseColor.rgb *= mix(0.76, 1.04, mix(0.5, tissueThread, tissueFiberAA));
diffuseColor.rgb *= mix(vec3(1.0), vec3(0.86, 0.85, 0.96), tissueTint * 0.8);
`,
    lit:
      CURVATURE +
      `
diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.55, 0.55, 0.62), tissueCavity * 0.6);
`,
    indirect: "0.8 * (1.0 - 0.4 * tissueCavity)",
    rough: "0.75 + 0.4 * tissueFine",
  },
};

/**
 * Trục chính của đám đỉnh (vector riêng lớn nhất của ma trận hiệp phương sai, lặp luỹ
 * thừa) + độ thon dài √(λ1/λ2) qua cùng ngưỡng 1,8–3,2 như tỉ lệ cạnh hộp bao, và trục
 * bề ngang (vector riêng thứ hai). Đỉnh dày ở chỗ cong nhiều thì lệch nhẹ — đủ cho
 * hướng vân, không phải hướng thớ thật.
 */
export function principalAxis(pos: Float32Array): { axis: number[]; width: number[] } {
  const n = pos.length / 3;
  let mx = 0, my = 0, mz = 0;
  for (let k = 0; k < pos.length; k += 3) { mx += pos[k]; my += pos[k + 1]; mz += pos[k + 2]; }
  mx /= n; my /= n; mz /= n;
  let xx = 0, xy = 0, xz = 0, yy = 0, yz = 0, zz = 0;
  for (let k = 0; k < pos.length; k += 3) {
    const x = pos[k] - mx, y = pos[k + 1] - my, z = pos[k + 2] - mz;
    xx += x * x; xy += x * y; xz += x * z; yy += y * y; yz += y * z; zz += z * z;
  }
  const mul = (v: number[]) => [xx * v[0] + xy * v[1] + xz * v[2], xy * v[0] + yy * v[1] + yz * v[2], xz * v[0] + yz * v[1] + zz * v[2]];
  const unit = (v: number[]) => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return v.map((c) => c / l); };
  // Bắt đầu từ cạnh dài nhất của hộp: không bao giờ vuông góc hẳn với trục cần tìm.
  const diag = [xx, yy, zz];
  let v = [0, 0, 0];
  v[diag.indexOf(Math.max(...diag))] = 1;
  for (let it = 0; it < 24; it++) v = unit(mul(v));
  const l1 = Math.hypot(...mul(v));
  // λ2 = λ lớn nhất trong mặt phẳng vuông góc v (khử v ra khỏi ma trận).
  const deflate = (u: number[]) => { const w = mul(u); const d = l1 * (u[0] * v[0] + u[1] * v[1] + u[2] * v[2]); return [w[0] - d * v[0], w[1] - d * v[1], w[2] - d * v[2]]; };
  let u = unit([v[1] - v[2], v[2] - v[0], v[0] - v[1]]);
  if (!Number.isFinite(u[0]) || Math.hypot(...u) < 0.5) u = unit([v[1], -v[0], 0]);
  for (let it = 0; it < 24; it++) u = unit(deflate(u));
  const l2 = Math.hypot(...deflate(u));
  return { axis: [...v, MathUtils.smoothstep(Math.sqrt(l1 / Math.max(l2, 1e-12)), 1.8, 3.2)], width: [...u, 0] };
}

/** Số khối tải song song — giữ như bản gốc: đủ lấp băng thông, không nghẽn kết nối. */
export const PARALLEL_CHUNKS = 3;
