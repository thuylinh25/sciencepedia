import { createSmoothDelta } from "@/lib/three/smooth-delta";

/**
 * Hằng số + kiểu dùng chung của cảnh Hệ Mặt Trời — tách khỏi `scene.tsx`
 * (audit M4) để các module cảnh con (quỹ đạo, vành đai, thiên thể) nhập
 * mà không tạo vòng phụ thuộc về `scene.tsx`.
 */

export type SceneSettings = {
  playing: boolean;
  speed: number;
  showOrbits: boolean;
  showLabels: boolean;
  realScale: boolean;
  /** Vệ tinh của Trái Đất, Sao Mộc, Sao Thổ và Sao Hải Vương */
  showMoons: boolean;
  /** Hành tinh lùn ngoài Sao Hải Vương và ba tiểu hành tinh có tên */
  showDwarfs: boolean;
};

/**
 * Hệ số tốc độ gốc của đồng hồ mô phỏng, nhân với `settings.speed` ở mọi
 * chuyển động theo đồng hồ: quỹ đạo và tự quay của hành tinh, vệ tinh, vành
 * đai tiểu hành tinh. Thanh trượt tốc độ của người dùng là hệ số nhân quanh
 * gốc này, không phải tốc độ tuyệt đối.
 *
 * 0,2 kể từ 2026-12-07. Ở gốc cũ (không có hệ số này, tức 1,0), Trái Đất —
 * orbitSpeed 1 — quay 0,28 rad/s nên hết một vòng trong ~22 giây và Sao Thuỷ
 * chỉ ~14 giây; chủ sản phẩm báo "các hành tinh đang di chuyển quá nhanh".
 * Ở gốc 0,2: Sao Thuỷ ~70 giây/vòng, Trái Đất ~112 giây/vòng (tức ~3,3 ngày
 * mô phỏng mỗi giây thật, lấy một vòng Trái Đất = 365,25 ngày) — thấy rõ
 * chuyển động nhưng là lướt chậm, không phải chạy đua.
 *
 * Thanh trượt 0,1×–5× giữ nguyên quanh gốc mới: 0,1× chậm tới ~0,33
 * ngày/giây cho người muốn ngắm, 5× quay lại đúng tốc độ gốc cũ cho người
 * muốn tua nhanh thời gian.
 */
export const BASE_TIME_RATE = 0.2;

/**
 * Delta đã kẹp/làm mượt của họ cảnh Hệ Mặt Trời — instance riêng từ
 * bản cài đặt dùng chung `lib/three/smooth-delta` (P2-3), để đồng hồ
 * cảnh Mặt Trời không ghi chung EMA với Ngân Hà/Vũ Trụ trong hành
 * trình thu phóng.
 */
export const smoothDelta = createSmoothDelta();
