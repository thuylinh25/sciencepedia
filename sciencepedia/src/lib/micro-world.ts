import { assetUrl } from "@/lib/asset";

/**
 * Các mô hình của hub "Thế giới vi mô" — những cấu trúc chỉ thấy được qua
 * kính hiển vi, gom vào một công cụ thay vì rải thành từng công cụ rời.
 *
 * Cùng quy tắc với bậc thang kích thước trong `models.ts`: một mô hình
 * CHƯA có trang thật thì `href` để trống và thẻ của nó KHÔNG được vẽ thành
 * liên kết bấm được — dựng liên kết chết còn tệ hơn không dựng gì. DNA nằm
 * ở đây với `status: "soon"` đúng vì lý do đó: thẻ hiện ở hub để người đọc
 * biết nó đang được xây, nhưng không dẫn đi đâu cả.
 */
export type MicroModel = {
  id: string;
  /** Chỉ có khi mô hình thật sự có trang */
  href?: string;
  status: "live" | "soon";
  name: string;
  nameEn: string;
  /** Kích thước đặc trưng của đối tượng, để người đọc hình dung tỉ lệ */
  scale: string;
  scaleEn: string;
  blurb: string;
  blurbEn: string;
  image?: string;
  color: string;
};

export const MICRO_MODELS: MicroModel[] = [
  {
    id: "animal-cell",
    href: "/animal-cell",
    status: "live",
    name: "Tế bào động vật",
    nameEn: "Animal Cell",
    scale: "~10–30 µm",
    scaleEn: "~10–30 µm",
    blurb:
      "Mô hình cắt lớp của một tế bào động vật: bấm vào từng bào quan — nhân, ti thể, bộ máy Golgi, lưới nội chất — để camera bay tới và xem chức năng, kích thước của nó.",
    blurbEn:
      "A cutaway model of an animal cell: click each organelle — nucleus, mitochondrion, Golgi apparatus, endoplasmic reticulum — to fly the camera to it and read what it does and how big it is.",
    image: assetUrl("explore/micro-world.jpg"),
    color: "#fb7185",
  },
  {
    id: "dna",
    status: "soon",
    name: "DNA",
    nameEn: "DNA",
    scale: "~2 nm bề rộng",
    scaleEn: "~2 nm wide",
    blurb:
      "Chuỗi xoắn kép ở cấp độ phân tử: xoay quanh từng cặp base và xem thông tin di truyền được ghi lại như thế nào.",
    blurbEn:
      "The double helix at molecular scale: orbit around each base pair and see how genetic information is written.",
    color: "#38bdf8",
  },
];

export function microModelById(id: string): MicroModel | undefined {
  return MICRO_MODELS.find((m) => m.id === id);
}
