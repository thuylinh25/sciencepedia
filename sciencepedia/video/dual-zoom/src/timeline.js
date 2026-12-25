/**
 * Trục thời gian: hàm thuần của SỐ KHUNG. Không đọc đồng hồ, không trạng thái.
 * Mọi con số khoa học lấy từ src/lib/dual-zoom.ts của app — không gõ lại ở đây.
 */
import {
  HUMAN_METRES,
  IN_SPAN,
  IN_STOPS,
  ORDERS_PER_SECOND,
  OUT_SPAN,
  OUT_STOPS,
  inExponent,
  inHeld,
  outExponent,
  stopDistance,
} from "@/lib/dual-zoom";

export const FPS = 30;
export const INTRO = 2;
export const JOURNEY = OUT_SPAN / ORDERS_PER_SECOND;
export const TOTAL_FRAMES = 990; // 33 s: phần kết là những gì còn lại (~4,3 s)
export const ENDING_START = INTRO + JOURNEY;

export function stateAt(frame) {
  const t = frame / FPS;
  const d = Math.min(Math.max(t - INTRO, 0) * ORDERS_PER_SECOND, OUT_SPAN);
  return {
    frame,
    t,
    d,
    outE: outExponent(d),
    inE: inExponent(d),
    held: inHeld(d),
    /** Giây kể từ lúc phía vào chạm giới hạn (âm = chưa chạm). */
    heldFor: t - INTRO - IN_SPAN / ORDERS_PER_SECOND,
    /** Giây kể từ lúc phía ra về đích (âm = chưa). */
    endFor: t - ENDING_START,
  };
}

/** Khung hình ở đúng khoảng đã đi `d`. */
export const frameAt = (d) => Math.round((INTRO + d / ORDERS_PER_SECOND) * FPS);

export const S = Object.fromEntries(
  [...OUT_STOPS, ...IN_STOPS].map((s) => [s.id, s.metres]),
);
export const E = Object.fromEntries(
  Object.entries(S).map(([k, m]) => [k, Math.log10(m)]),
);
export { HUMAN_METRES, IN_SPAN, OUT_SPAN, IN_STOPS, OUT_STOPS, stopDistance };
