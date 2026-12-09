/**
 * Bốn cấp của hành trình thu phóng, từ vũ trụ quan sát được xuống Trái Đất.
 *
 * Hành trình dừng ở Trái Đất chứ không đi tiếp xuống châu lục, sinh vật và con
 * người. Bốn cấp này đều là mô hình 3D thật, cùng một ngôn ngữ hình ảnh; ba cấp
 * dưới thì một cấp dùng lại chính quả cầu Trái Đất nhìn gần và hai cấp còn lại
 * phải minh hoạ bằng ảnh chụp, nên đoạn cuối đổi hẳn chất liệu giữa chừng. Kết
 * thúc ở hành tinh của mình là một cái kết trọn vẹn hơn là đuối dần.
 *
 * Dừng ở đây không có nghĩa là ngõ cụt: ở cấp Trái Đất, trang đặt một lối
 * xuống hub thế giới vi mô ("Tiếp tục xuống: Tế bào", xem `zoom-journey.tsx`)
 * — là link rời hành trình chứ không phải cấp thứ năm, danh sách cấp này
 * vẫn đúng bốn.
 *
 * Mỗi cấp là một cảnh 3D riêng chứ không phải một cảnh duy nhất phóng to liên
 * tục. Dải tỉ lệ ở đây là khoảng 19 bậc độ lớn, vượt xa độ chính xác của số
 * thực 32-bit mà WebGL dùng, nên ép vào cùng một cảnh thì hình học sẽ rã. Cảm
 * giác liền mạch được tạo bằng cách thu phóng và hoà mờ giữa hai cảnh liền kề
 * — đúng cách các trang "Powers of Ten" vẫn làm.
 */

export type ZoomLevel = {
  id: string;
  name: string;
  nameEn: string;
  /** Tên ngắn cho thanh cấp — tên đầy đủ không lọt bốn ô trên điện thoại */
  shortName: string;
  shortNameEn: string;
  /** Kích thước đặc trưng, hiển thị cho người xem */
  size: string;
  sizeEn: string;
  /** Kích thước quy ra mét, dùng để tính bội số giữa hai cấp */
  metres: number;
  blurb: string;
  blurbEn: string;
  /** Trang chi tiết tương ứng, nếu có */
  href?: string;
  /** Lưu ý hiện ngay trong khung khi cảnh KHÔNG vẽ theo tỉ lệ thật. Chỉ ghi
      cho cảnh đã kiểm là bị nén — không đoán cho các cảnh còn lại. */
  note?: string;
  noteEn?: string;
  color: string;
};

export const ZOOM_LEVELS: ZoomLevel[] = [
  {
    id: "universe",
    name: "Vũ trụ quan sát được",
    nameEn: "The observable universe",
    shortName: "Vũ trụ",
    shortNameEn: "Universe",
    size: "93 tỉ năm ánh sáng",
    sizeEn: "93 billion light-years",
    metres: 8.8e26,
    blurb:
      "Các thiên hà không rải đều mà tụ thành sợi và tường bao quanh những khoảng rỗng khổng lồ. Đây là cấu trúc lớn nhất mà vũ trụ có.",
    blurbEn:
      "Galaxies are not spread evenly but strung into filaments and walls around enormous voids. This is the largest structure the universe has.",
    href: "/universe",
    color: "#6366f1",
  },
  {
    id: "milky-way",
    name: "Ngân Hà",
    nameEn: "The Milky Way",
    shortName: "Ngân Hà",
    shortNameEn: "Milky Way",
    size: "105.000 năm ánh sáng",
    sizeEn: "105,000 light-years",
    metres: 9.9e20,
    blurb:
      "Một trong hàng trăm tỉ thiên hà. Chứa 100–400 tỉ ngôi sao, và Mặt Trời là một trong số đó, cách tâm 26.670 năm ánh sáng.",
    blurbEn:
      "One of hundreds of billions of galaxies, holding 100–400 billion stars. The Sun is one of them, 26,670 light-years from the centre.",
    href: "/milky-way",
    color: "#8b5cf6",
  },
  {
    id: "solar-system",
    name: "Hệ Mặt Trời",
    nameEn: "The Solar System",
    shortName: "Hệ Mặt Trời",
    shortNameEn: "Solar System",
    size: "9 tỉ km",
    sizeEn: "9 billion km",
    metres: 9e12,
    blurb:
      "Tám hành tinh quanh một ngôi sao trung bình. Ở tỉ lệ của Ngân Hà, cả hệ này nhỏ hơn một điểm ảnh.",
    blurbEn:
      "Eight planets around an average star. At the scale of the galaxy, the whole system is smaller than a pixel.",
    href: "/solar-system",
    /* `realScale: false` trong zoom-journey: bán kính là `displayRadius` và
       quỹ đạo nén theo căn bậc hai khoảng cách (xem `solar-data.ts`). */
    note: "Kích thước và khoảng cách trong cảnh không theo tỉ lệ.",
    noteEn: "Sizes and distances in this scene are not to scale.",
    color: "#f59e0b",
  },
  {
    id: "earth",
    name: "Trái Đất",
    nameEn: "Earth",
    shortName: "Trái Đất",
    shortNameEn: "Earth",
    size: "12.756 km",
    sizeEn: "12,756 km",
    metres: 1.2756e7,
    blurb:
      "Hành tinh thứ ba, và cho tới nay là nơi duy nhất được biết có sự sống. Toàn bộ lịch sử loài người diễn ra trên lớp vỏ mỏng của quả cầu này.",
    blurbEn:
      "The third planet, and so far the only place known to hold life. All of human history has happened on the thin skin of this ball.",
    color: "#38bdf8",
  },
];

/** Bội số kích thước giữa một cấp và cấp ngay sau nó. */
export function stepRatio(index: number): number | null {
  const current = ZOOM_LEVELS[index];
  const next = ZOOM_LEVELS[index + 1];
  if (!current || !next) return null;
  return current.metres / next.metres;
}

/** Bậc độ lớn của một cấp, làm tròn: 8,8 × 10²⁶ m → 27. */
export function magnitude(level: ZoomLevel): number {
  return Math.round(Math.log10(level.metres));
}
