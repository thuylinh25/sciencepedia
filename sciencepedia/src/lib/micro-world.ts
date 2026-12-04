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
    id: "red-blood-cell",
    href: "/micro-world/red-blood-cell",
    status: "live",
    name: "Hồng cầu",
    nameEn: "Red Blood Cell",
    scale: "~7–8 µm",
    scaleEn: "~7–8 µm",
    blurb:
      "Tế bào duy nhất trong cơ thể tự loại bỏ nhân của mình: đĩa lõm hai mặt, chứa khoảng 300 triệu phân tử hemoglobin, sinh ra chỉ để chở oxy.",
    blurbEn:
      "The one cell that throws away its own nucleus: a biconcave disc carrying some 300 million haemoglobin molecules, built only to transport oxygen.",
    image: assetUrl("explore/red-blood-cell.jpg"),
    color: "#e05252",
  },
  {
    id: "neuron",
    href: "/micro-world/neuron",
    status: "live",
    name: "Tế bào thần kinh",
    nameEn: "Neuron",
    scale: "sợi trục tới ~1 m",
    scaleEn: "axon up to ~1 m",
    blurb:
      "Tế bào dài nhất cơ thể: đuôi gai nhận tín hiệu, sợi trục bọc myelin truyền xung điện đi xa tới một mét, đầu tận cùng phát tín hiệu tiếp.",
    blurbEn:
      "The body's longest cell: dendrites receive signals, a myelin-wrapped axon carries the impulse as far as a metre, and the terminals pass it on.",
    image: assetUrl("explore/neuron.jpg"),
    color: "#f0a6c0",
  },
  {
    id: "cardiac-muscle",
    href: "/micro-world/cardiac-muscle",
    status: "live",
    name: "Tế bào cơ tim",
    nameEn: "Cardiac Muscle Cell",
    scale: "~100 µm",
    scaleEn: "~100 µm",
    blurb:
      "Chỉ có ở tim: tế bào phân nhánh nối nhau bằng đĩa xen thành một mạng — bấm vào sợi cơ và các nhân để xem chúng phối hợp co đồng bộ thế nào.",
    blurbEn:
      "Found only in the heart: branched cells linked by intercalated discs into one network — click the fibres and nuclei to see how they contract in sync.",
    image: assetUrl("explore/cardiac-muscle.jpg"),
    color: "#fb7185",
  },
  {
    id: "skeletal-muscle",
    href: "/micro-world/skeletal-muscle",
    status: "live",
    name: "Tế bào cơ vân",
    nameEn: "Skeletal Muscle Fibre",
    scale: "dài tới 30 cm",
    scaleEn: "up to 30 cm long",
    blurb:
      "Một sợi cơ là MỘT tế bào khổng lồ hợp từ hàng trăm tế bào con, mang hàng trăm nhân ép ở rìa — dài tới 30 cm, co theo ý muốn của bạn.",
    blurbEn:
      "One fibre is ONE giant cell fused from hundreds of smaller cells, carrying hundreds of rim-pressed nuclei — up to 30 cm long, contracting at your command.",
    image: assetUrl("explore/skeletal-muscle.jpg"),
    color: "#fda4af",
  },
  {
    id: "smooth-muscle",
    href: "/micro-world/smooth-muscle",
    status: "live",
    name: "Tế bào cơ trơn",
    nameEn: "Smooth Muscle Cell",
    scale: "~50–500 µm",
    scaleEn: "~50–500 µm",
    blurb:
      "Hình thoi, đúng một nhân phình ở giữa, không vân: lớp cơ âm thầm đẩy thức ăn dọc ruột và điều tiết mạch máu của bạn mỗi ngày.",
    blurbEn:
      "Spindle-shaped, exactly one plump central nucleus, no stripes: the quiet muscle pushing food along your gut and sizing your blood vessels every day.",
    image: assetUrl("explore/smooth-muscle.jpg"),
    color: "#fdba74",
  },
  {
    id: "sperm",
    href: "/micro-world/sperm",
    status: "live",
    name: "Tinh trùng",
    nameEn: "Sperm Cell",
    scale: "~50 µm",
    scaleEn: "~50 µm",
    blurb:
      "Tế bào nhỏ nhất của nam giới: một cái đầu chứa nửa bộ gen và một roi dài để bơi — toàn bộ thiết kế dồn cho một chuyến đi duy nhất.",
    blurbEn:
      "The male body's smallest cell: a head carrying half a genome and a long swimming tail — the whole design staked on a single journey.",
    image: assetUrl("explore/sperm.jpg"),
    color: "#a5b4fc",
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
