/**
 * Thời gian trượt camera "đưa đích về giữa khung" của hành trình Zoom,
 * mili giây — mục 3 của P2 ("khoảng 300 ms").
 *
 * Hằng số thuần ở lib, KHÔNG nằm trong `center-target-rig.tsx`
 * (PERF-05): vỏ `zoom-journey.tsx` cần con số này để khoá thao tác
 * trong lúc camera trượt, mà import giá trị từ tệp rig (import three +
 * react-three-fiber) sẽ kéo three.js vào tải đầu dù mọi cảnh đã
 * `dynamic(..., ssr:false)`.
 */
export const CENTER_MS = 300;
