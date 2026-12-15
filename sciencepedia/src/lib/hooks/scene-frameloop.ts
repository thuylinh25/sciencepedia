/**
 * Luật dừng vòng lặp render 3D (PERF-10, kiểm toán UX 2026-12-15):
 * mặc định R3F render mỗi khung hình vô hạn kể cả khi canvas đã cuộn
 * khỏi màn hình hoặc tab bị ẩn — GPU vẫn chạy, pin vẫn hao, nhất là
 * trang dài có nhiều canvas (trang chủ: hero + xem trước Hệ Mặt Trời
 * + thẻ hub). Luật dùng chung: ngoài viewport HOẶC tab ẩn thì
 * `frameloop="never"`; quay lại thì trả đúng nhịp nền của cảnh
 * (`always` cho cảnh chuyển động liên tục, `demand` cho cảnh tĩnh đã
 * có InvalidateOnRender + OrbitControls tự invalidate khi tương tác,
 * `never` cho thẻ hub không active). Thuần tuý để test khoá luật mà
 * không cần trình duyệt; hook gắn IntersectionObserver +
 * visibilitychange nằm ở shell-kit (`useSceneFrameloop`).
 */

export type SceneFrameloop = "always" | "demand" | "never";

export type SceneVisibility = {
  /** Canvas (gần) trong viewport — IntersectionObserver báo. */
  inViewport: boolean;
  /** Tab đang ẩn — `document.hidden`. */
  documentHidden: boolean;
};

export function resolveSceneFrameloop(
  base: SceneFrameloop,
  visibility: SceneVisibility,
): SceneFrameloop {
  if (!visibility.inViewport || visibility.documentHidden) return "never";
  return base;
}
