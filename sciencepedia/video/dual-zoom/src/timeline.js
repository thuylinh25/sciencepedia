/**
 * Dòng thời gian: mọi thứ là hàm thuần của số khung hình.
 * Con số lấy từ dual-zoom.ts của trang web — không gõ lại kích thước ở đây.
 */
import {
  HUMAN_METRES,
  IN_SPAN,
  IN_STOPS,
  ORDERS_PER_SECOND,
  OUT_SPAN,
  OUT_STOPS,
  inExponent,
  outExponent,
  stopDistance,
} from "@/lib/dual-zoom";

export const FPS = 30;
export const INTRO = 2;
export const JOURNEY = OUT_SPAN / ORDERS_PER_SECOND;
export const ENDING = 4.3;
export const TOTAL_FRAMES = Math.round((INTRO + JOURNEY + ENDING) * FPS);

/** Bề ngang khung hình (mét) = FIELD × 10^số mũ: vật đúng cỡ chiếm ~59% khung. */
export const FIELD = 1.7;

export function at(frame) {
  const t = frame / FPS;
  // Tuyến tính tuyệt đối, một bậc mỗi giây, không nắn để hai cảnh khớp nhau.
  const d = Math.min(Math.max((t - INTRO) * ORDERS_PER_SECOND, 0), OUT_SPAN);
  return {
    frame,
    t,
    d,
    eOut: outExponent(d),
    eIn: inExponent(d),
    held: d >= IN_SPAN,
    sinceHold: t - INTRO - IN_SPAN / ORDERS_PER_SECOND,
    sinceEnd: t - INTRO - JOURNEY,
  };
}

/**
 * Chữ ngắn trên màn hình. `size*` phải là đoạn con của chú thích trong
 * dual-zoom.ts (check.mjs kiểm) để video không nói con số khác trang web.
 * `from`/`to`: khoảng d mà tên được hiện.
 */
const TEXT = {
  human: { size: "1,7 m", sizeEn: "1.7 m", from: -9, to: 2.2 },
  earth: { size: "12.756 km", sizeEn: "12,756 km", from: 5.4, to: 8.4 },
  "solar-system": { size: "~9 tỉ km", sizeEn: "~9 billion km", from: 11.1, to: 14.4 },
  "milky-way": { size: "105.000 năm ánh sáng", sizeEn: "105,000 light-years", from: 19.2, to: 21.75 },
  "galaxy-group": { name: "Nhóm Địa phương", size: "10 triệu năm ánh sáng", sizeEn: "10 million light-years", from: 21.75, to: 23.9 },
  universe: { size: "93 tỉ năm ánh sáng", sizeEn: "93 billion light-years", from: 24.6, to: 99 },
  palm: { size: "", sizeEn: "", from: -9, to: 0.94 },
  organ: { name: "Trái tim", nameEn: "The heart", size: "12 cm", sizeEn: "12 cm", from: 0.94, to: 2.9 },
  cell: { size: "~10 micromét", sizeEn: "~10 micrometres", from: 4.1, to: 6.7 },
  dna: { size: "~2 nanômét", sizeEn: "~2 nanometres", from: 7.6, to: 9.4 },
  molecule: { name: "Phân tử nước", nameEn: "Water molecule", size: "0,28 nanômét", sizeEn: "0.28 nanometres", from: 9.4, to: 10.12 },
  atom: { size: "~0,1 nanômét", sizeEn: "~0.1 nanometres", from: 10.12, to: 12.9 },
  nucleus: { size: "~10 femtômét", sizeEn: "~10 femtometres", from: 12.9, to: 14.62 },
  proton: { size: "~1,7 femtômét", sizeEn: "~1.7 femtometres", from: 14.62, to: 16.5 },
  "quark-limit": { name: "Quark", nameEn: "Quarks", size: "Nhỏ hơn 10⁻¹⁸ m", sizeEn: "Smaller than 10⁻¹⁸ m", from: 16.5, to: 99 },
};

function build(stops) {
  return stops.map((s) => {
    const x = TEXT[s.id];
    if (!x) throw new Error(`Thiếu chữ cho trạm ${s.id}`);
    return {
      ...x,
      id: s.id,
      name: x.name ?? s.name,
      nameEn: x.nameEn ?? s.nameEn,
      metres: s.metres,
      at: stopDistance(s),
      illustrative: !!s.illustrative,
      limit: !!s.limit,
      source: s,
    };
  });
}

export const OUT = build(OUT_STOPS);
export const IN = build(IN_STOPS);
export { HUMAN_METRES, IN_SPAN, OUT_SPAN };
