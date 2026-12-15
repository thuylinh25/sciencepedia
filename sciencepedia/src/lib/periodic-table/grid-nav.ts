import { ELEMENTS, ELEMENT_BY_NUMBER } from "./elements";

/**
 * Điều hướng bàn phím trong lưới bảng tuần hoàn (A11Y-04, audit UX
 * 2026-12-15) — theo HÌNH HỌC thật của bảng, không theo số thứ tự.
 *
 * Cách cũ cộng/trừ 1 và 18 vào số nguyên tử: ArrowRight từ H (ô 1,1)
 * nhảy sang Li ở hàng dưới thay vì He ở cuối hàng, ArrowDown từ Ba
 * (2,6) đáp xuống Ac thuộc dãy Actini tách rời. Ở đây mỗi phím tìm ô
 * gần nhất cùng hàng (trái/phải) hoặc cùng cột (lên/xuống) theo toạ độ
 * `xpos`/`ypos` của dữ kiện, nên:
 *
 * - khoảng trống giữa bảng (H → He, Be → B) được nhảy qua trong cùng
 *   một hàng;
 * - ô giữ chỗ 57–70 / 89–102 ở cột 3 hàng 6/7 không phải nguyên tố nên
 *   cột 3 đi Y (3,5) → La (3,9), nhảy qua khe hở hàng 8;
 * - dãy f (hàng 9/10) nối lên bảng chính theo đúng cột của nó
 *   (Lu 17,9 ↑ Ts 17,7; La 3,9 ↓ Ac 3,10);
 * - hết hàng/cột thì đứng yên (không quấn sang hàng khác) — đúng
 *   pattern grid của ARIA APG.
 *
 * Home/End: đầu/cuối hàng hiện tại; Ctrl+Home/Ctrl+End: ô đầu tiên
 * (H) / cuối cùng (Og) của toàn bảng.
 */

export type GridNavKey =
  | "ArrowLeft"
  | "ArrowRight"
  | "ArrowUp"
  | "ArrowDown"
  | "Home"
  | "End";

export function isGridNavKey(key: string): key is GridNavKey {
  return (
    key === "ArrowLeft" ||
    key === "ArrowRight" ||
    key === "ArrowUp" ||
    key === "ArrowDown" ||
    key === "Home" ||
    key === "End"
  );
}

/**
 * Số nguyên tử đích khi bấm `key` tại ô `current`, hoặc chính
 * `current` khi không còn ô nào theo hướng đó.
 */
export function nextElementNumber(
  current: number,
  key: GridNavKey,
  ctrlKey = false,
): number {
  const from = ELEMENT_BY_NUMBER.get(current);
  if (!from) return current;

  if (key === "Home" || key === "End") {
    if (ctrlKey) return key === "Home" ? 1 : 118;
    const row = ELEMENTS.filter((e) => e.ypos === from.ypos);
    const target =
      key === "Home"
        ? row.reduce((a, b) => (b.xpos < a.xpos ? b : a))
        : row.reduce((a, b) => (b.xpos > a.xpos ? b : a));
    return target.number;
  }

  const horizontal = key === "ArrowLeft" || key === "ArrowRight";
  const forward = key === "ArrowRight" || key === "ArrowDown";

  let best: (typeof ELEMENTS)[number] | null = null;
  let bestDistance = Infinity;
  for (const candidate of ELEMENTS) {
    if (candidate.number === current) continue;
    // Cùng hàng khi đi ngang, cùng cột khi đi dọc — không bao giờ
    // đáp chéo sang cột/hàng khác.
    if (horizontal ? candidate.ypos !== from.ypos : candidate.xpos !== from.xpos)
      continue;
    const delta = horizontal
      ? candidate.xpos - from.xpos
      : candidate.ypos - from.ypos;
    if (forward ? delta <= 0 : delta >= 0) continue;
    const distance = Math.abs(delta);
    if (distance < bestDistance) {
      bestDistance = distance;
      best = candidate;
    }
  }
  return best?.number ?? current;
}
