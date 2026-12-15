/**
 * Màu + bán kính hiển thị của nguyên tử trong Reaction Lab — dữ liệu
 * thuần, KHÔNG import three.js (PERF-05): hằng số dùng chung đặt trong
 * tệp cảnh 3D (`lab-scene.tsx`) khiến bất kỳ vỏ trang nào import chúng
 * cũng kéo theo cả three.js vào tải đầu, phá tách chunk của
 * `dynamic(..., ssr:false)`. Đặt ở lib để vỏ và cảnh cùng đọc một nguồn
 * mà không ai phải import tệp cảnh.
 *
 * Màu theo quy ước CPK phổ biến (H trắng, O đỏ, Cl xanh lá, Na tím…),
 * chỉnh sáng cho đọc được trên nền sân khấu tối. Bán kính là bán kính
 * hiển thị tương đối (không phải bán kính nguyên tử thật theo pm) —
 * chọn để phân tử đọc rõ, phương trình mới là dữ kiện thật.
 */
export const ELEMENT_COLORS: Record<string, string> = {
  H: "#E8EDF7",
  O: "#F0563F",
  Na: "#AB5CF2",
  Cl: "#3ECF5A",
  C: "#8B93A7",
  N: "#5B8DEF",
  Fe: "#E06633",
  Mg: "#7FB069",
  Zn: "#7D80B0",
  Ca: "#2EB8A6",
  Cu: "#C87533",
  S: "#F2C230",
  Ag: "#C0C6CE",
};

export const ATOM_RADIUS: Record<string, number> = {
  H: 0.3,
  O: 0.52,
  Na: 0.5,
  Cl: 0.52,
  C: 0.44,
  N: 0.48,
  Fe: 0.5,
  Mg: 0.5,
  Zn: 0.5,
  Ca: 0.55,
  Cu: 0.5,
  S: 0.52,
  Ag: 0.52,
};

export function atomRadiusOf(symbol: string): number {
  return ATOM_RADIUS[symbol] ?? 0.42;
}

export function elementColorOf(symbol: string): string {
  return ELEMENT_COLORS[symbol] ?? "#94a3b8";
}

/** Nhãn chữ tối trên nền sáng (H) / sáng trên nền tối (còn lại). */
export function elementLabelColorOf(symbol: string): string {
  return symbol === "H" || symbol === "S" || symbol === "Ag"
    ? "#33415C"
    : "#ffffff";
}
