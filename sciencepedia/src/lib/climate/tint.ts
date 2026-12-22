/**
 * Màu nhuộm nhiệt của quả địa cầu theo độ ấm so với 1880–1900.
 * Tách khỏi globe-scene để test được thang màu bằng số liệu thật:
 * 1880 (+0,04 °C) phải khác nhìn thấy được với 1960 (+0,19), 2025
 * (+1,41) và 2100 kịch bản cao — bản cũ độ mờ 0,05–0,18 làm cả ba
 * mốc đầu gần như một màu (Linh báo 2026-12-22: đổi năm không thấy
 * mô hình đổi). Thang mới: lạnh xanh ngọc → vàng → cam → đỏ đậm,
 * độ mờ tăng theo độ ấm, trần 0,58 để bề mặt vẫn đọc được.
 */
export function tintFor(anomaly: number): {
  rgb: [number, number, number];
  opacity: number;
} {
  const stops: [number, [number, number, number]][] = [
    [-0.4, [0.22, 0.62, 0.98]], // xanh lạnh
    [0, [0.2, 0.85, 0.75]], // xanh ngọc quanh mốc tiền công nghiệp
    [0.4, [0.98, 0.8, 0.35]], // vàng
    [1.2, [0.98, 0.45, 0.2]], // cam
    [2.5, [0.94, 0.22, 0.22]], // đỏ
    [4.4, [0.8, 0.1, 0.16]], // đỏ đậm kịch bản cao 2100
  ];
  const v = Math.max(stops[0][0], Math.min(stops[stops.length - 1][0], anomaly));
  let i = 0;
  while (i < stops.length - 2 && v > stops[i + 1][0]) i++;
  const [v0, c0] = stops[i];
  const [v1, c1] = stops[i + 1];
  const t = (v - v0) / (v1 - v0);
  return {
    rgb: [
      c0[0] + (c1[0] - c0[0]) * t,
      c0[1] + (c1[1] - c0[1]) * t,
      c0[2] + (c1[2] - c0[2]) * t,
    ],
    opacity: Math.min(0.58, Math.max(0.14, 0.16 + anomaly * 0.15)),
  };
}
