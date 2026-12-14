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
  /** Mặt phẳng hoàng đạo — mốc để đo mọi độ nghiêng quỹ đạo */
  showEcliptic: boolean;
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
 * Delta đã kẹp và làm mượt cho mọi chuyển động theo đồng hồ của cảnh.
 *
 * Delta thô của R3F là thời gian thật giữa hai khung hình, và nhịp
 * khung hình trên máy thật không đều: một khung 8 ms rồi một khung
 * 33 ms khiến góc quỹ đạo tiến bước ngắn rồi bước dài luân phiên —
 * hành tinh trông như rung lắc lên xuống dọc quỹ đạo (Linh báo
 * 2026-12-14), và một lần khựng dài (chuyển tab quay lại, GC) thì
 * hành tinh nhảy cóc một đoạn. Hai lớp chữa:
 *
 * · Kẹp ở 1/30 s: khựng dài chỉ làm mô phỏng chậm lại một nhịp thay
 *   vì nhảy cóc. Dưới 30 fps bền vững mô phỏng chạy chậm hơn thời
 *   gian thật — đánh đổi chuẩn của mọi vòng lặp game.
 * · Trung bình trượt mũ (α = 0,15): bước góc mỗi khung gần như đều
 *   nhau bất kể nhịp khung hình, trong khi tốc độ trung bình giữ
 *   nguyên vì EMA hội tụ về delta trung bình.
 *
 * Trạng thái nằm ở module và khoá theo `elapsedTime` của đồng hồ
 * cảnh: mọi `useFrame` trong cùng một khung nhận cùng một delta đã
 * mượt (gọi lại trong cùng khung trả giá trị đã tính), và các cảnh
 * khác nhau trên cùng trang chỉ làm EMA cập nhật thêm vài lần —
 * mượt ít đi một chút, không sai tốc độ.
 */
let lastElapsed = -1;
let smoothedDelta = 1 / 60;

export function smoothDelta(delta: number, elapsedTime: number): number {
  if (elapsedTime === lastElapsed) return smoothedDelta;
  lastElapsed = elapsedTime;
  const clamped = Math.min(delta, 1 / 30);
  smoothedDelta += (clamped - smoothedDelta) * 0.15;
  return smoothedDelta;
}
