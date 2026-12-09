/**
 * Chuỗi thang bậc kích thước — NGUỒN DUY NHẤT của tám trạm
 * (nguyên tử → DNA → tế bào → cơ thể → Trái Đất → Hệ Mặt Trời →
 * Ngân Hà → Vũ trụ).
 *
 * Trước PR này danh sách trạm sống riêng trong `scale-rail.tsx` (thanh
 * hành trình ở trang chủ). Kiểm toán UX di động 2026-12-09 (§3 khuyến
 * nghị 3, §6.5, §13.6) yêu cầu MỌI trang thuộc chuỗi đều mang thẻ hành
 * trình ở cuối trang với trạm trước/sau — muốn vậy dữ liệu chuỗi phải
 * là một lib dùng chung, không phải hằng số chôn trong một component
 * của trang chủ. Nay:
 *
 * - `components/home/scale-rail.tsx` (trang chủ) đọc từ đây;
 * - `components/journey-card.tsx` (cuối các trang chuỗi) đọc từ đây.
 *
 * Tên + thang đo của từng trạm KHÔNG nằm ở đây: chúng là copy, sống ở
 * namespace i18n `journey.nodes.<id>` (cùng key ScaleRail vẫn dùng) để
 * hai ngôn ngữ không bao giờ lệch nhau vì một bản sao trong code.
 *
 * Chuỗi này khác hẳn hai "thang" còn lại của site, đừng gộp:
 * `lib/models.ts` SCALE_RUNGS là thang bậc RIÊNG của các mô hình vũ
 * trụ (Mặt Trăng → … → Ngân Hà, có nấc không có trang), còn
 * `lib/journeys.ts` là ba hành trình biên tập của hub vi mô. Chuỗi ở
 * đây là câu chuyện "từ vi mô đến vĩ mô" của trang chủ: tám trạm, trạm
 * nào cũng có trang thật — không trạm ma, không trạm "sắp có" (quy tắc
 * ScaleRail giữ từ đầu).
 */

export type ScaleStation = {
  id: string;
  /** Icon hiển thị của trạm (cùng glyph ScaleRail vẫn vẽ). */
  icon: string;
  /** Màu nhận dạng của trạm — chấm trên thanh ray + điểm nhấn của thẻ. */
  accent: string;
  /** Đích thật của trạm (đường dẫn không tiền tố locale). */
  href: string;
};

export const SCALE_CHAIN: readonly ScaleStation[] = [
  { id: "atom", icon: "⚛️", accent: "#a78bfa", href: "/periodic-table" },
  { id: "dna", icon: "🧬", accent: "#34d399", href: "/micro-world/dna" },
  { id: "cell", icon: "🔬", accent: "#34d399", href: "/micro-world" },
  { id: "human", icon: "🧍", accent: "#fb7185", href: "/human-atlas" },
  { id: "earth", icon: "🌍", accent: "#38bdf8", href: "/earth-live" },
  { id: "solar", icon: "🪐", accent: "#f59e0b", href: "/solar-system" },
  { id: "milkyway", icon: "🌌", accent: "#818cf8", href: "/milky-way" },
  { id: "universe", icon: "🌀", accent: "#f472b6", href: "/universe" },
];

/** Vị trí 0-based của một trạm trong chuỗi; -1 nếu id không thuộc chuỗi. */
export function scaleStationIndex(id: string): number {
  return SCALE_CHAIN.findIndex((station) => station.id === id);
}

export type ScaleNeighbors = {
  /** Trạm hiện tại. */
  current: ScaleStation;
  /** Trạm liền trước (nhỏ hơn); null ở đầu chuỗi. */
  previous: ScaleStation | null;
  /** Trạm liền sau (lớn hơn); null ở cuối chuỗi. */
  next: ScaleStation | null;
  /** Vị trí 1-based của trạm hiện tại — để in "Trạm 3/8". */
  position: number;
  /** Tổng số trạm trong chuỗi. */
  total: number;
};

/**
 * Trạm trước/sau của một trạm. Id không thuộc chuỗi trả null — thẻ
 * hành trình thà không hiện còn hơn hiện sai vị trí.
 */
export function scaleNeighbors(id: string): ScaleNeighbors | null {
  const index = scaleStationIndex(id);
  if (index < 0) return null;
  return {
    current: SCALE_CHAIN[index],
    previous: SCALE_CHAIN[index - 1] ?? null,
    next: SCALE_CHAIN[index + 1] ?? null,
    position: index + 1,
    total: SCALE_CHAIN.length,
  };
}
