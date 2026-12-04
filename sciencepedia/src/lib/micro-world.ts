import { assetUrl } from "@/lib/asset";

/**
 * Các mô hình của hub "Thế giới vi mô" — những cấu trúc chỉ thấy được qua
 * kính hiển vi, gom vào một công cụ thay vì rải thành từng công cụ rời.
 *
 * Cùng quy tắc với bậc thang kích thước trong `models.ts`: một mô hình
 * CHƯA có trang thật thì `href` để trống và thẻ của nó KHÔNG được vẽ thành
 * liên kết bấm được — dựng liên kết chết còn tệ hơn không dựng gì. Tế bào
 * trứng nằm ở đây với `status: "soon"` đúng vì lý do đó: khảo sát
 * 2026-12-04 không tìm được mô hình trứng nào đạt chuẩn trên Sketchfab,
 * thẻ hiện ở hub để người đọc biết nó đang được tìm nguồn, nhưng không
 * dẫn đi đâu cả.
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
    id: "white-blood-cell",
    href: "/micro-world/white-blood-cell",
    status: "live",
    name: "Bạch cầu trung tính",
    nameEn: "Neutrophil",
    scale: "~10–12 µm",
    scaleEn: "~10–12 µm",
    blurb:
      "Loại bạch cầu đông nhất: màng trong mờ nhìn xuyên vào nhân tím chia 3–5 thùy, hàng trăm hạt enzyme và bộ máy Golgi — bấm vào từng phần để xem.",
    blurbEn:
      "The most abundant white blood cell: through its translucent membrane you can see the purple 3–5-lobed nucleus, hundreds of enzyme granules and the Golgi apparatus — click each part to explore.",
    image: assetUrl("explore/white-blood-cell.jpg"),
    color: "#a78bfa",
  },
  {
    id: "platelet",
    href: "/micro-world/platelet",
    status: "live",
    name: "Tiểu cầu",
    nameEn: "Platelet",
    scale: "~2–4 µm",
    scaleEn: "~2–4 µm",
    blurb:
      "Mảnh tế bào nhỏ nhất trong máu, không có nhân: mô hình cho thấy nó ở trạng thái hoạt hoá — phình to, mọc chân giả gai góc để bịt vết thương.",
    blurbEn:
      "The blood's smallest fragment, with no nucleus: the model shows it activated — swollen and sprouting spiky pseudopods to plug a wound.",
    image: assetUrl("explore/platelet.jpg"),
    color: "#ef4444",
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
    id: "egg-cell",
    status: "soon",
    name: "Tế bào trứng",
    nameEn: "Egg Cell (Ovum)",
    scale: "~100 µm",
    scaleEn: "~100 µm",
    blurb:
      "Tế bào lớn nhất của cơ thể người — to đến mức nhìn thấy bằng mắt thường như một chấm nhỏ. Mô hình đạt chuẩn cho loại tế bào này vẫn đang được tìm nguồn.",
    blurbEn:
      "The human body's largest cell — big enough to see with the naked eye as a tiny dot. A model good enough for this cell is still being sourced.",
    color: "#fbbf24",
  },
  {
    id: "dna",
    href: "/micro-world/dna",
    status: "live",
    name: "DNA",
    nameEn: "DNA",
    scale: "~2 nm bề rộng",
    scaleEn: "~2 nm wide",
    blurb:
      "Chuỗi xoắn kép ở cấp độ phân tử: hai dải ruy-băng là khung đường–phosphate, các que ở giữa là từng cặp base — xoay quanh chúng và xem thông tin di truyền được ghi lại như thế nào.",
    blurbEn:
      "The double helix at molecular scale: two ribbons form the sugar–phosphate backbone and the sticks between them are the base pairs — orbit around them and see how genetic information is written.",
    image: assetUrl("explore/dna.jpg"),
    color: "#f472b6",
  },
];

export function microModelById(id: string): MicroModel | undefined {
  return MICRO_MODELS.find((m) => m.id === id);
}
