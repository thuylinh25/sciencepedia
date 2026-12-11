import { BUILD_TARGETS, KNOWN_BY_ID } from "./build";

/**
 * Logic kéo-thả của Reaction Lab (báo lỗi 2026-12-11: "không kéo phân tử
 * đích vào khung giữa được").
 *
 * Trước đây chế độ Build the Molecule không có đường kéo nào cả: thẻ phân
 * tử đích và ô nguyên tử ghép đều là nút bấm thuần, còn handler drop trên
 * sân khấu chỉ cấp nguyên tử cho Sandbox. Kéo bằng HTML5 drag-and-drop
 * (Sandbox cũ) cũng không chạy trên cảm ứng. Nay mọi nguồn kéo dùng chung
 * pointer events (chuột + cảm ứng + bút); module này giữ phần quyết định
 * thuần — ngưỡng bắt đầu kéo, kiểm tra điểm thả, và hành động khi thả —
 * để kiểm thử được không cần DOM. Phần gắn listener/hiển thị ghost nằm ở
 * reaction-lab.tsx.
 */

/** Thứ đang được kéo từ cột trái vào sân khấu 3D. */
export type LabDragPayload =
  | { kind: "sandbox-element"; symbol: string }
  | { kind: "build-atom"; symbol: string }
  | { kind: "build-target"; targetId: string };

/**
 * Quãng đường tối thiểu (px) để một lần nhấn giữ thành kéo. Dưới ngưỡng
 * này thao tác vẫn là bấm/chạm chọn như cũ — kéo không nuốt mất click.
 */
export const DRAG_THRESHOLD_PX = 6;

export function exceedsDragThreshold(
  dx: number,
  dy: number,
  threshold: number = DRAG_THRESHOLD_PX,
): boolean {
  return dx * dx + dy * dy > threshold * threshold;
}

export interface RectLike {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

/** Điểm thả có nằm trong khung sân khấu không (biên tính là trong). */
export function pointInRect(x: number, y: number, rect: RectLike): boolean {
  return x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom;
}

/**
 * Các nguyên tử cấu thành của một phân tử đích, để thả vào workspace ở
 * dạng chưa nối liên kết — người học vẫn tự chạm từng cặp để nối, đúng
 * bài toán ghép. Đích "free" hoặc id lạ → mảng rỗng (chỉ chọn đích, dọn
 * workspace như khi bấm chọn).
 */
export function seedSymbolsForTarget(targetId: string): string[] {
  const target = BUILD_TARGETS.find((x) => x.id === targetId);
  if (!target?.moleculeId) return [];
  const molecule = KNOWN_BY_ID.get(target.moleculeId);
  return molecule ? [...molecule.atoms] : [];
}

/** Hành động khi thả một payload vào sân khấu. */
export type LabDropAction =
  | { type: "add-sandbox-element"; symbol: string }
  | { type: "add-build-atom"; symbol: string }
  | { type: "seed-build-target"; targetId: string; symbols: string[] };

export function resolveDropAction(payload: LabDragPayload): LabDropAction {
  switch (payload.kind) {
    case "sandbox-element":
      return { type: "add-sandbox-element", symbol: payload.symbol };
    case "build-atom":
      return { type: "add-build-atom", symbol: payload.symbol };
    case "build-target":
      return {
        type: "seed-build-target",
        targetId: payload.targetId,
        symbols: seedSymbolsForTarget(payload.targetId),
      };
  }
}
