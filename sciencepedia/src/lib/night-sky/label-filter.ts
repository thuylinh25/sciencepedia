/**
 * Chòm sao được GIỮ NHÃN TÊN khi khung trời hẹp (điện thoại).
 *
 * Engine vẽ nhãn cho mọi chòm lọt vào khung và không né chồng nhau —
 * ở bề ngang ~400px các nhãn đè nhau và đè cả đồng hồ/credit, không
 * đọc được (Linh báo 2026-12-04, mockup đã duyệt cùng ngày). Quy tắc
 * đã duyệt: chỉ giảm NHÃN — đường kẻ và vùng bấm xem thông tin vẫn đủ
 * 88 chòm; màn hẹp chỉ in tên 12 chòm hoàng đạo + các chòm lớn quen
 * thuộc dưới đây (26 chòm).
 *
 * Giá trị là viết tắt IAU đúng như cột đầu của
 * `public/night-sky/lines_latin.json` (dữ liệu nhãn của engine).
 * `label-filter.test.ts` đọc thẳng tệp đó và khẳng định mọi viết tắt
 * ở đây đều tồn tại — sửa sai một chữ là test đỏ, tránh cảnh lọc
 * nhầm lặng lẽ.
 */
export const PROMINENT_CONSTELLATION_LABELS: readonly string[] = [
  // 12 chòm hoàng đạo
  "Ari",
  "Tau",
  "Gem",
  "Cnc",
  "Leo",
  "Vir",
  "Lib",
  "Sco",
  "Sgr",
  "Cap",
  "Aqr",
  "Psc",
  // Chòm lớn / quen thuộc
  "Ori", // Lạp Hộ (Orion)
  "UMa", // Đại Hùng
  "UMi", // Tiểu Hùng
  "Cas", // Thiên Hậu (Cassiopeia)
  "Cyg", // Thiên Nga
  "Lyr", // Thiên Cầm (Lyra)
  "Aql", // Thiên Ưng (Aquila)
  "Peg", // Phi Mã (Pegasus)
  "And", // Thiên Tiên (Andromeda)
  "Per", // Anh Tiên (Perseus)
  "Boo", // Mục Phu (Boötes)
  "Her", // Vũ Tiên (Hercules)
  "CMa", // Đại Khuyển (Canis Major)
  "Aur", // Ngự Phu (Auriga)
];

/** Bề ngang khung (px CSS) dưới mức này thì bật lọc nhãn. */
export const NARROW_SKY_WIDTH_PX = 640;
