import { assetUrl } from "@/lib/asset";

/**
 * Các mô hình của hub "Thế giới vi mô" — những cấu trúc chỉ thấy được qua
 * kính hiển vi, gom vào một công cụ thay vì rải thành từng công cụ rời.
 *
 * Cùng quy tắc với bậc thang kích thước trong `models.ts`: một mô hình
 * CHƯA có trang thật thì `href` để trống và thẻ của nó KHÔNG được vẽ thành
 * liên kết bấm được — dựng liên kết chết còn tệ hơn không dựng gì. Tế bào
 * trứng từng nằm ở đây với `status: "soon"` đúng vì lý do đó (khảo sát
 * 2026-12-04 không tìm được mô hình đạt chuẩn trên Sketchfab); nó chỉ
 * chuyển sang "live" khi tìm được bộ mô hình xúc giác của Tactiles
 * (Julio Hidalgo, CC BY-SA 4.0) ngoài Sketchfab.
 */
export type MicroGroupId =
  | "organelles"
  | "blood-immunity"
  | "nervous-sensory"
  | "muscle-bone-reproduction"
  | "connective-epithelium"
  | "plants-photosynthesis"
  | "microbes-viruses"
  | "molecules";

export type MicroModel = {
  id: string;
  /** Chỉ có khi mô hình thật sự có trang */
  href?: string;
  status: "live" | "soon";
  /** Nhóm chủ đề trên hub (xem MICRO_GROUPS). Mọi mô hình thuộc đúng
   *  một nhóm — kể cả "animal-cell" (đầu nhóm Bào quan, thẻ nổi bật). */
  group: MicroGroupId;
  /**
   * Nguồn hình học, để thẻ hub ghi trung thực ngay từ khâu khám phá:
   * "schematic" = mô hình sơ đồ Sciencepedia tự dựng (credit trong
   * cell-types.json ghi rõ "Mô hình sơ đồ …"), "sourced" = lưới lấy từ
   * nguồn ngoài có ghi công/giấy phép ở trang chi tiết. Test
   * micro-world.test.ts khoá trường này khớp credit từng mô hình —
   * thêm mô hình mới mà khai sai nguồn sẽ đỏ test, không lặng lẽ sai.
   */
  geometry: "schematic" | "sourced";
  /**
   * Tính cách chuyển động nhẹ ở trang chi tiết (kiểm toán 2026-12-18,
   * nối vào `ModelPresentation.motion` của lõi render — xem
   * presentation.ts): "brownian" cho phân tử + vi sinh vật/virus trôi
   * trong dịch, "still" cho cấu trúc gần như tĩnh (thần kinh/cảm giác,
   * cấu trúc thực vật, xương/trứng — chỉ tự xoay), "breathing" cho tế
   * bào/bào quan sống (kể cả cơ co rút, máu trôi, tảo bơi — xấp xỉ
   * gần nhất trong ba kiểu lõi hỗ trợ). Test micro-world.test.ts khoá
   * số lượng + quy tắc theo nhóm. DNA/tế bào động vật có cảnh riêng
   * không qua ModelScene nên trường này là khai báo tính cách, cảnh
   * riêng tự thể hiện.
   */
  motion: "breathing" | "brownian" | "still";
  name: string;
  nameEn: string;
  /** Kích thước đặc trưng của đối tượng, để người đọc hình dung tỉ lệ */
  scale: string;
  scaleEn: string;
  blurb: string;
  blurbEn: string;
  image?: string;
  color: string;
  /**
   * Điều kiện khớp bài viết "Đọc thêm" (kiểm toán M7): slug danh mục +
   * thẻ mà chủ đề của mô hình này thuộc về. Bài khớp thật được tính từ
   * CSDL lúc dựng trang (xem `pickRelated` ở `src/lib/related-articles.ts`);
   * mô hình không khai thì trang của nó không có khối đọc thêm — kho bài
   * hiện tại không có bài nào đủ liên quan là chuyện bình thường, không
   * lấp bằng bài lạc đề.
   *
   * Đợt P2-4 (2026-12-14) khai thêm 8/14 mô hình còn thiếu, chỉ nơi kho
   * bài có bằng chứng thật: tế bào/ribosome/ATP synthase → danh mục Tế
   * bào và Phân tử; hồng cầu/hemoglobin → Sinh lý (bài thiếu máu nói
   * thẳng về hồng cầu + hemoglobin); tế bào que → thẻ Não bộ (bài thị
   * giác); vi khuẩn/herpes → Miễn dịch + Vi sinh vật (bài hệ miễn dịch
   * nhận diện virus, hệ vi sinh, CRISPR từ vi khuẩn). Sáu mô hình cố ý
   * CHƯA khai vì kho chưa có bài đủ gần — tiểu cầu, tế bào xương,
   * insulin, tế bào thực vật, lục lạp, diệp lục a: khai danh mục rộng
   * cho chúng sẽ hiện bài sinh lý/quang hợp lạc đề. Có bài thật về
   * đông máu/xương/tiểu đường/quang hợp thì khai lúc đó.
   */
  articleMatch?: { categories: string[]; tags: string[] };
  /**
   * Slug của entity trong knowledge graph mà mô hình này trình bày
   * (kiểm toán kiến trúc 2026-12-14, P3 — mô hình thành node graph
   * nhẹ). CHỈ khai khi entity THẬT SỰ tồn tại: có trong
   * `docs/content/entity-plan*.json` hoặc do script biên tập đã tạo,
   * cùng quy tắc với `entitySlug` của glossary (P1-4). Test
   * `journeys.test.ts` kiểm mọi giá trị khai ở đây đều thuộc tập
   * entity có bằng chứng trong repo.
   *
   * Rà 2026-12-14: 0/32 mô hình có entity khớp trong repo — kế hoạch
   * entity hiện phủ chủ yếu thiên văn/sức khoẻ, chưa tới tế bào/phân
   * tử. Trường để trống cho cả 32 là nói đúng sự thật; tạo entity mới
   * (kèm loại, Wikidata QID, cạnh) là quyết định biên tập qua
   * entity-plan, không suy từ tên mô hình. Hàng đợi việc ấy nằm trong
   * báo cáo lỗ hổng tiên quyết (`docs/reports/`).
   */
  entitySlug?: string;
  /** Góc xoay Y ban đầu (rad) của mô hình 3D trên thẻ hub, khi góc mặc
   *  định không phải góc đẹp nhất của mô hình đó */
  cardAngle?: number;
  /** Góc xoay Y ban đầu (rad) của mô hình trên trang chi tiết — cùng quy
   *  ước với `cardAngle`: chỉ đặt khi hướng nhà chung (HOME_DIR) không
   *  phải góc đọc rõ hình nhất của mô hình (vd kháng thể IgG: ở góc 0 hai
   *  cánh Fab chồng rút vào nhau thành một khối, xoay 0.8 rad mới mở ra
   *  thành chữ Y) */
  detailAngle?: number;
};

export const MICRO_MODELS: MicroModel[] = [
  {
    id: "animal-cell",
    articleMatch: { categories: ["te-bao-va-phan-tu"], tags: [] },
    group: "organelles",
    geometry: "sourced",
    motion: "breathing",
    href: "/micro-world/animal-cell",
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
    articleMatch: { categories: ["sinh-ly-va-trao-doi-chat"], tags: ["y-hoc"] },
    group: "blood-immunity",
    geometry: "sourced",
    motion: "breathing",
    href: "/micro-world/red-blood-cell",
    status: "live",
    name: "Hồng cầu",
    nameEn: "Red Blood Cell",
    scale: "~7–8 µm",
    scaleEn: "~7–8 µm",
    blurb:
      "Tế bào trưởng thành không còn nhân: đĩa lõm hai mặt, chứa khoảng 300 triệu phân tử hemoglobin, sinh ra chỉ để chở oxy.",
    blurbEn:
      "A mature cell with no nucleus left: a biconcave disc carrying some 300 million haemoglobin molecules, built only to transport oxygen.",
    image: assetUrl("explore/red-blood-cell.jpg"),
    color: "#e05252",
  },
  {
    id: "white-blood-cell",
    articleMatch: { categories: ["mien-dich"], tags: ["vi-sinh-vat"] },
    group: "blood-immunity",
    geometry: "sourced",
    motion: "breathing",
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
    group: "blood-immunity",
    geometry: "sourced",
    motion: "breathing",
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
    id: "lymphocyte",
    articleMatch: { categories: ["mien-dich"], tags: ["vi-sinh-vat"] },
    group: "blood-immunity",
    geometry: "sourced",
    motion: "breathing",
    href: "/micro-world/lymphocyte",
    status: "live",
    name: "Tế bào lympho",
    nameEn: "Lymphocyte",
    scale: "~6–15 µm",
    scaleEn: "~6–15 µm",
    blurb:
      "Bạch cầu của trí nhớ miễn dịch: nhân lớn gần như lấp đầy tế bào, bào tương chỉ còn một vành mỏng — gồm các dòng B, T và NK, mỗi dòng một nhiệm vụ.",
    blurbEn:
      "The white cell of immune memory: a huge nucleus filling almost the whole cell, cytoplasm shrunk to a thin rim — split into B, T and NK lines, each with its own job.",
    image: assetUrl("explore/lymphocyte.jpg"),
    color: "#60a5fa",
  },
  {
    id: "monocyte",
    articleMatch: { categories: ["mien-dich"], tags: ["vi-sinh-vat"] },
    group: "blood-immunity",
    geometry: "sourced",
    motion: "breathing",
    href: "/micro-world/monocyte",
    status: "live",
    name: "Bạch cầu đơn nhân",
    nameEn: "Monocyte",
    scale: "~12–20 µm",
    scaleEn: "~12–20 µm",
    blurb:
      "Bạch cầu lớn nhất: nhân hình hạt đậu cong trong thân tế bào trong mờ — tuần tra trong máu một thời gian ngắn rồi vào mô, hoá thành đại thực bào.",
    blurbEn:
      "The largest white blood cell: a curved, kidney-shaped nucleus inside a translucent body — it patrols the blood briefly, then enters the tissues and becomes a macrophage.",
    image: assetUrl("explore/monocyte.jpg"),
    color: "#818cf8",
  },
  {
    id: "eosinophil",
    articleMatch: { categories: ["mien-dich"], tags: ["vi-sinh-vat"] },
    group: "blood-immunity",
    geometry: "sourced",
    motion: "breathing",
    href: "/micro-world/eosinophil",
    status: "live",
    name: "Bạch cầu ưa acid",
    nameEn: "Eosinophil",
    scale: "~10–12 µm",
    scaleEn: "~10–12 µm",
    blurb:
      "Thợ săn giun của hệ miễn dịch: nhân đúng hai thùy trong thân tế bào hồng trong mờ — hiếm trong máu, nhưng là nhân vật trung tâm của ký sinh trùng và dị ứng.",
    blurbEn:
      "The immune system's worm hunter: an exactly two-lobed nucleus inside a translucent pink body — rare in the blood, but central to parasites and allergies.",
    image: assetUrl("explore/eosinophil.jpg"),
    color: "#f472b6",
  },
  {
    id: "basophil",
    articleMatch: { categories: ["mien-dich"], tags: ["vi-sinh-vat"] },
    group: "blood-immunity",
    geometry: "sourced",
    motion: "breathing",
    href: "/micro-world/basophil",
    status: "live",
    name: "Bạch cầu ưa kiềm",
    nameEn: "Basophil",
    scale: "~10–12 µm",
    scaleEn: "~10–12 µm",
    blurb:
      "Bạch cầu hiếm nhất — dưới 1%: khối nhân tím hình chữ S trong thân tế bào trong mờ, mang theo 'chuông báo động' histamine của phản ứng viêm và dị ứng.",
    blurbEn:
      "The rarest white blood cell — under 1%: an S-shaped purple nucleus inside a translucent body, carrying the histamine 'alarm bell' of inflammation and allergy.",
    image: assetUrl("explore/basophil.jpg"),
    color: "#8b5cf6",
  },
  {
    id: "macrophage",
    articleMatch: { categories: ["mien-dich"], tags: ["vi-sinh-vat"] },
    group: "blood-immunity",
    geometry: "sourced",
    motion: "breathing",
    href: "/micro-world/macrophage",
    status: "live",
    name: "Đại thực bào",
    nameEn: "Macrophage",
    scale: "~10–30 µm",
    scaleEn: "~10–30 µm",
    blurb:
      "“Kẻ ăn lớn” của các mô: vươn chân giả nuốt vi khuẩn và xác tế bào chết — mô hình bắt đúng khoảnh khắc nó đang ôm lấy mấy con vi khuẩn để nuốt.",
    blurbEn:
      "The tissues' “big eater”: it reaches out pseudopods to swallow bacteria and dead cells — this model catches it mid-meal, wrapped around several bacteria.",
    image: assetUrl("explore/macrophage.jpg"),
    color: "#d6b25e",
  },
  {
    id: "neuron",
    articleMatch: { categories: [], tags: ["nao-bo"] },
    group: "nervous-sensory",
    geometry: "sourced",
    motion: "still",
    href: "/micro-world/neuron",
    status: "live",
    name: "Tế bào thần kinh",
    nameEn: "Neuron",
    scale: "sợi trục tới ~1 m",
    scaleEn: "axon up to ~1 m",
    blurb:
      "Tế bào dài nhất cơ thể: đuôi gai nhận tín hiệu, sợi trục truyền xung điện đi xa tới một mét, đầu tận cùng phát tín hiệu tiếp.",
    blurbEn:
      "The body's longest cell: dendrites receive signals, the axon carries the impulse as far as a metre, and the terminals pass it on.",
    image: assetUrl("explore/neuron.jpg"),
    color: "#f0a6c0",
  },
  {
    id: "rod-cell",
    articleMatch: { categories: [], tags: ["nao-bo"] },
    group: "nervous-sensory",
    geometry: "sourced",
    motion: "still",
    href: "/micro-world/rod-cell",
    status: "live",
    name: "Tế bào que",
    nameEn: "Rod Cell",
    scale: "dài ~100 µm",
    scaleEn: "~100 µm long",
    blurb:
      "Tế bào cảm quang của bóng tối: chồng đĩa chứa sắc tố rhodopsin bắt được cả photon đơn lẻ — khoảng 120 triệu tế bào như thế này trong mỗi võng mạc.",
    blurbEn:
      "The photoreceptor of darkness: a stack of rhodopsin-filled discs sensitive to single photons — about 120 million of these in each retina.",
    image: assetUrl("explore/rod-cell.jpg"),
    color: "#f472b6",
  },
  {
    id: "cone-cell",
    articleMatch: { categories: [], tags: ["nao-bo"] },
    group: "nervous-sensory",
    geometry: "schematic",
    motion: "still",
    href: "/micro-world/cone-cell",
    status: "live",
    name: "Tế bào nón",
    nameEn: "Cone Cell",
    scale: "dài ~40–50 µm",
    scaleEn: "~40–50 µm long",
    blurb:
      "Cặp đôi của tế bào que: đoạn ngoài thuôn hình nón chứa sắc tố nhạy ba dải bước sóng — so sánh ba tín hiệu ấy là cách mắt nhìn thấy màu. Mô hình sơ đồ do Sciencepedia tự dựng.",
    blurbEn:
      "The rod's partner: a tapered outer segment holding pigments sensitive to three wavelength bands — comparing those three signals is how the eye sees colour. Schematic model built by Sciencepedia.",
    image: assetUrl("explore/cone-cell.jpg"),
    color: "#e11d48",
  },
  {
    id: "schwann-cell",
    articleMatch: { categories: [], tags: ["nao-bo"] },
    group: "nervous-sensory",
    geometry: "schematic",
    motion: "still",
    href: "/micro-world/schwann-cell",
    status: "live",
    name: "Tế bào Schwann",
    nameEn: "Schwann Cell",
    scale: "đoạn myelin ~0,2–1 mm",
    scaleEn: "myelin segment ~0.2–1 mm",
    blurb:
      "Mỗi tế bào quấn một đoạn sợi trục ngoại biên trong bao myelin cách điện, để xung điện nhảy cóc từ eo Ranvier này sang eo kia. Mô hình sơ đồ do Sciencepedia tự dựng.",
    blurbEn:
      "Each cell wraps one segment of a peripheral axon in insulating myelin, so the impulse jumps from node of Ranvier to node. Schematic model built by Sciencepedia.",
    image: assetUrl("explore/schwann-cell.jpg"),
    color: "#d97706",
  },
  {
    id: "microglia",
    articleMatch: { categories: [], tags: ["nao-bo"] },
    group: "nervous-sensory",
    geometry: "schematic",
    motion: "still",
    href: "/micro-world/microglia",
    status: "live",
    name: "Vi bào đệm",
    nameEn: "Microglia",
    scale: "nhánh toả ~50 µm",
    scaleEn: "branches span ~50 µm",
    blurb:
      "Tế bào miễn dịch thường trú của não: nhánh phân cành liên tục rà soát xung quanh, gặp tổn thương thì đổi dạng và nuốt sạch mảnh vụn. Mô hình sơ đồ do Sciencepedia tự dựng.",
    blurbEn:
      "The brain's resident immune cell: branching processes constantly survey the surroundings, and on meeting damage it changes shape and engulfs the debris. Schematic model built by Sciencepedia.",
    image: assetUrl("explore/microglia.jpg"),
    color: "#0d9488",
  },
  {
    id: "cardiac-muscle",
    articleMatch: { categories: [], tags: ["van-dong"] },
    group: "muscle-bone-reproduction",
    geometry: "sourced",
    motion: "breathing",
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
    // Góc 5,2 rad: ba bó sợi tách rời nhau và cầu nối dày giữa hai bó
    // hiện rõ nhất (điểm khác cơ vân) — chọn từ hai vòng render thử
    // 14 góc của chính mô hình, 2026-12-04 (4,8 rad thử trước đó cho
    // cầu nối quá mảnh, nhìn ở cỡ thẻ không rõ).
    cardAngle: 5.2,
  },
  {
    id: "skeletal-muscle",
    articleMatch: { categories: [], tags: ["van-dong"] },
    group: "muscle-bone-reproduction",
    geometry: "sourced",
    motion: "breathing",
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
    articleMatch: { categories: [], tags: ["van-dong"] },
    group: "muscle-bone-reproduction",
    geometry: "sourced",
    motion: "breathing",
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
    id: "osteocyte",
    group: "muscle-bone-reproduction",
    geometry: "sourced",
    motion: "still",
    href: "/micro-world/osteocyte",
    status: "live",
    name: "Tế bào xương",
    nameEn: "Osteocyte",
    scale: "thân ~10–20 µm",
    scaleEn: "body ~10–20 µm",
    blurb:
      "Tế bào sống chôn trong xương: nằm trong một hốc nhỏ giữa chất nền cứng, vươn hàng chục tua qua các ống li ti để cảm nhận lực và bảo trì cả bộ xương.",
    blurbEn:
      "The cell entombed in bone: it sits in a tiny vault in the hard matrix and reaches dozens of tendrils through microscopic canals to sense strain and maintain the skeleton.",
    image: assetUrl("explore/osteocyte.jpg"),
    color: "#c084fc",
  },
  {
    id: "sperm",
    articleMatch: { categories: ["di-truyen"], tags: ["dna"] },
    group: "muscle-bone-reproduction",
    geometry: "sourced",
    motion: "breathing",
    href: "/micro-world/sperm",
    status: "live",
    name: "Tinh trùng",
    nameEn: "Sperm Cell",
    scale: "~50–60 µm",
    scaleEn: "~50–60 µm",
    blurb:
      "Một trong những tế bào nhỏ nhất của nam giới: một cái đầu chứa nửa bộ gen và một roi dài để bơi — toàn bộ thiết kế dồn cho một chuyến đi duy nhất.",
    blurbEn:
      "One of the male body's smallest cells: a head carrying half a genome and a long swimming tail — the whole design staked on a single journey.",
    image: assetUrl("explore/sperm.jpg"),
    color: "#a5b4fc",
  },
  {
    id: "egg-cell",
    articleMatch: { categories: ["di-truyen"], tags: ["dna"] },
    group: "muscle-bone-reproduction",
    geometry: "sourced",
    motion: "still",
    href: "/micro-world/egg-cell",
    status: "live",
    name: "Tế bào trứng",
    nameEn: "Egg Cell (Ovum)",
    scale: "~100 µm",
    scaleEn: "~100 µm",
    blurb:
      "Tế bào lớn nhất của cơ thể người — to đến mức nhìn thấy bằng mắt thường như một chấm nhỏ. Mô hình là bộ xúc giác ba lớp lồng nhau (vành tia, màng sáng, tế bào chất) kèm một tinh trùng cắm ở giữa.",
    blurbEn:
      "The human body's largest cell — big enough to see with the naked eye as a tiny dot. The model is a tactile three-layer set (corona radiata, zona pellucida, cytoplasm) with a sperm plugged into its centre.",
    image: assetUrl("explore/egg-cell.jpg"),
    color: "#fbbf24",
  },
  {
    id: "adipocyte",
    group: "connective-epithelium",
    geometry: "schematic",
    motion: "breathing",
    href: "/micro-world/adipocyte",
    status: "live",
    name: "Tế bào mỡ",
    nameEn: "Adipocyte (Fat Cell)",
    scale: "~50–100 µm",
    scaleEn: "~50–100 µm",
    blurb:
      "Tế bào gần như chỉ gồm một giọt mỡ: giọt lipid lớn chiếm gần hết thể tích, ép nhân dẹt sát rìa — kho năng lượng, lớp đệm và tuyến hormone trong một tế bào. Mô hình sơ đồ do Sciencepedia tự dựng.",
    blurbEn:
      "A cell that is almost entirely one drop of fat: a single large lipid droplet fills it and presses the nucleus flat against the edge — energy store, cushion and hormone gland in one cell. Schematic model built by Sciencepedia.",
    image: assetUrl("explore/adipocyte.jpg"),
    color: "#f59e0b",
  },
  {
    id: "goblet-cell",
    group: "connective-epithelium",
    geometry: "schematic",
    motion: "breathing",
    href: "/micro-world/goblet-cell",
    status: "live",
    name: "Tế bào đài",
    nameEn: "Goblet Cell",
    scale: "cao ~20–30 µm",
    scaleEn: "~20–30 µm tall",
    blurb:
      "Chiếc chén sống lót ruột và đường thở: đáy hẹp chứa nhân, miệng chén chứa đầy hạt mucin sẵn sàng phóng thích thành lớp chất nhầy bảo vệ. Mô hình sơ đồ do Sciencepedia tự dựng.",
    blurbEn:
      "A living cup lining the gut and airways: a narrow base holding the nucleus and a wide cup packed with mucin granules ready to release as protective mucus. Schematic model built by Sciencepedia.",
    image: assetUrl("explore/goblet-cell.jpg"),
    color: "#2dd4bf",
  },
  {
    id: "endothelial-cell",
    group: "connective-epithelium",
    geometry: "schematic",
    motion: "breathing",
    href: "/micro-world/endothelial-cell",
    status: "live",
    name: "Tế bào nội mô",
    nameEn: "Endothelial Cell",
    scale: "dài ~25–50 µm",
    scaleEn: "~25–50 µm long",
    blurb:
      "Tấm lát sống lót mặt trong mọi mạch máu: tế bào dẹt kéo dài theo dòng chảy, nhân phồng ở giữa, rìa mỏng khóa chặt với tế bào kề — hàng rào quyết định chất gì được rời khỏi máu. Mô hình sơ đồ do Sciencepedia tự dựng.",
    blurbEn:
      "The living tile lining the inside of every blood vessel: a flattened cell stretched along the flow, nucleus bulging at the centre, thin edges locked to its neighbours — the barrier deciding what may leave the blood. Schematic model built by Sciencepedia.",
    image: assetUrl("explore/endothelial-cell.jpg"),
    color: "#fb7185",
  },
  {
    id: "mitochondrion",
    group: "organelles",
    geometry: "schematic",
    motion: "breathing",
    href: "/micro-world/mitochondrion",
    status: "live",
    name: "Ti thể",
    nameEn: "Mitochondrion",
    scale: "dài ~1–10 µm",
    scaleEn: "~1–10 µm long",
    blurb:
      "Nhà máy điện của tế bào tách riêng để xem kỹ: màng trong gấp thành nếp cristae, chất nền chứa DNA vòng và ribosome riêng — di sản của vi khuẩn tổ tiên. Mô hình sơ đồ do Sciencepedia tự dựng.",
    blurbEn:
      "The cell's power plant on its own: inner membrane folded into cristae, matrix holding circular DNA and its own ribosomes — a legacy of its bacterial ancestor. Schematic model built by Sciencepedia.",
    image: assetUrl("explore/mitochondrion-v2.jpg"),
    color: "#f97316",
  },
  {
    id: "cell-nucleus",
    group: "organelles",
    geometry: "schematic",
    motion: "breathing",
    href: "/micro-world/cell-nucleus",
    status: "live",
    name: "Nhân tế bào",
    nameEn: "Cell Nucleus",
    scale: "~5–10 µm",
    scaleEn: "~5–10 µm",
    blurb:
      "Trung tâm điều khiển tách riêng để xem kỹ: màng kép xuyên lỗ nhân, chất nhiễm sắc xoắn bên trong và hạch nhân lắp ráp ribosome. Mô hình sơ đồ do Sciencepedia tự dựng.",
    blurbEn:
      "The control centre on its own: a double envelope pierced by nuclear pores, tangled chromatin inside and the nucleolus assembling ribosomes. Schematic model built by Sciencepedia.",
    image: assetUrl("explore/cell-nucleus.jpg"),
    color: "#a78bfa",
  },
  {
    id: "golgi-apparatus",
    group: "organelles",
    geometry: "schematic",
    motion: "breathing",
    href: "/micro-world/golgi-apparatus",
    status: "live",
    name: "Bộ máy Golgi",
    nameEn: "Golgi Apparatus",
    scale: "rộng ~1–3 µm",
    scaleEn: "~1–3 µm wide",
    blurb:
      "Bưu điện của tế bào tách riêng để xem kỹ: chồng túi dẹt từ mặt cis nhận hàng tới mặt trans xuất hàng, túi vận chuyển vây quanh. Mô hình sơ đồ do Sciencepedia tự dựng.",
    blurbEn:
      "The cell's post office on its own: a stack of flattened sacs from the receiving cis face to the shipping trans face, ringed by transport vesicles. Schematic model built by Sciencepedia.",
    image: assetUrl("explore/golgi-apparatus-v2.jpg"),
    color: "#34d399",
  },
  {
    id: "ribosome-80s",
    group: "organelles",
    geometry: "schematic",
    motion: "breathing",
    href: "/micro-world/ribosome-80s",
    status: "live",
    name: "Ribosome 80S",
    nameEn: "Ribosome (80S)",
    scale: "~25–30 nm",
    scaleEn: "~25–30 nm",
    blurb:
      "Cỗ máy lắp ráp protein của tế bào nhân thực tách riêng để xem kỹ: hai tiểu đơn vị kẹp sợi mRNA, tRNA mang amino acid tới và chuỗi protein mới sinh luồn qua đường hầm thoát. Mô hình sơ đồ do Sciencepedia tự dựng.",
    blurbEn:
      "The eukaryotic protein assembly machine on its own: two subunits clamping an mRNA strand, tRNAs delivering amino acids and the growing chain threading out of the exit tunnel. Schematic model built by Sciencepedia.",
    image: assetUrl("explore/ribosome-80s.jpg"),
    color: "#8b5cf6",
  },
  {
    id: "endoplasmic-reticulum",
    group: "organelles",
    geometry: "schematic",
    motion: "breathing",
    href: "/micro-world/endoplasmic-reticulum",
    status: "live",
    name: "Lưới nội chất",
    nameEn: "Endoplasmic Reticulum",
    scale: "mạng lưới khắp tế bào",
    scaleEn: "network throughout the cell",
    blurb:
      "Mạng màng nối nhân với Golgi: lưới hạt gắn ribosome tổng hợp protein, lưới trơn dạng ống làm lipid và giải độc, lòng lưới là nơi protein gấp cuộn. Mô hình sơ đồ do Sciencepedia tự dựng.",
    blurbEn:
      "The membrane network linking nucleus to Golgi: ribosome-studded rough ER making proteins, tubular smooth ER making lipids and detoxifying, and the lumen where proteins fold. Schematic model built by Sciencepedia.",
    image: assetUrl("explore/endoplasmic-reticulum.jpg"),
    color: "#38bdf8",
  },
  {
    id: "lysosome",
    group: "organelles",
    geometry: "schematic",
    motion: "breathing",
    href: "/micro-world/lysosome",
    status: "live",
    name: "Lysosome",
    nameEn: "Lysosome",
    scale: "~0,1–1,2 µm",
    scaleEn: "~0.1–1.2 µm",
    blurb:
      "Dạ dày của tế bào tách riêng để xem kỹ: túi màng chứa enzyme thủy phân, lòng axit pH 4,5–5 được giữ bằng bơm proton, tiêu hoá mầm bệnh và bào quan hỏng. Mô hình sơ đồ do Sciencepedia tự dựng.",
    blurbEn:
      "The cell's stomach on its own: a membrane sac of hydrolytic enzymes, an acidic pH 4.5–5 interior maintained by proton pumps, digesting pathogens and worn-out organelles. Schematic model built by Sciencepedia.",
    image: assetUrl("explore/lysosome.jpg"),
    color: "#f43f5e",
  },
  {
    id: "dna",
    articleMatch: { categories: [], tags: ["dna"] },
    group: "molecules",
    geometry: "sourced",
    motion: "brownian",
    href: "/micro-world/dna",
    status: "live",
    name: "DNA",
    nameEn: "DNA",
    scale: "~2 nm bề rộng",
    scaleEn: "~2 nm wide",
    blurb:
      "Chuỗi xoắn kép ở cấp độ phân tử, dựng lại từ dữ liệu PDB 1BNA: khung đường–phosphate ôm lấy 12 cặp base được tô màu theo loại — bấm vào từng base và xem quy tắc bắt cặp A–T, G–C.",
    blurbEn:
      "The double helix at molecular scale, rebuilt from PDB 1BNA data: a sugar–phosphate backbone around 12 base pairs coloured by base type — click individual bases and explore the A–T / G–C pairing rules.",
    image: assetUrl("explore/dna.jpg"),
    color: "#f472b6",
  },
  {
    id: "hemoglobin",
    articleMatch: { categories: ["sinh-ly-va-trao-doi-chat"], tags: ["y-hoc"] },
    group: "molecules",
    geometry: "sourced",
    motion: "brownian",
    href: "/micro-world/hemoglobin",
    status: "live",
    name: "Hemoglobin",
    nameEn: "Hemoglobin",
    scale: "~5–6 nm",
    scaleEn: "~5–6 nm",
    blurb:
      "Protein chở oxy bên trong hồng cầu (xem thẻ Hồng cầu): 4 chuỗi globin, 4 nhóm heme, gắn được 4 phân tử O₂.",
    blurbEn:
      "The oxygen carrier inside red blood cells (see the Red blood cell card): 4 globin chains, 4 heme groups, carrying 4 O₂ molecules.",
    image: assetUrl("explore/hemoglobin.jpg"),
    color: "#f43f5e",
  },
  {
    id: "insulin",
    group: "molecules",
    geometry: "sourced",
    motion: "brownian",
    href: "/micro-world/insulin",
    status: "live",
    name: "Insulin (hexamer kẽm)",
    nameEn: "Insulin (zinc hexamer)",
    scale: "~5 nm",
    scaleEn: "~5 nm",
    blurb:
      "Hormone hạ đường huyết ở dạng hexamer quanh 2 ion kẽm — dạng cất kho trong tuyến tụy trước khi tiết vào máu.",
    blurbEn:
      "The blood-sugar hormone as a hexamer around two zinc ions — the storage form kept in the pancreas before release into the blood.",
    image: assetUrl("explore/insulin.jpg"),
    color: "#f59e0b",
  },
  {
    id: "antibody",
    articleMatch: { categories: ["mien-dich"], tags: ["vi-sinh-vat"] },
    group: "molecules",
    geometry: "sourced",
    motion: "brownian",
    href: "/micro-world/antibody",
    status: "live",
    name: "Kháng thể IgG",
    nameEn: "Antibody (IgG)",
    scale: "~15 nm",
    scaleEn: "~15 nm",
    blurb:
      "Kháng thể hình chữ Y: 2 chuỗi nặng, 2 chuỗi nhẹ, và 2 vị trí gắn kháng nguyên giống hệt nhau ở đầu hai cánh tay.",
    blurbEn:
      "A Y-shaped antibody: 2 heavy chains, 2 light chains, and two identical antigen-binding sites at the tips of its arms.",
    image: assetUrl("explore/antibody.jpg"),
    color: "#a78bfa",
    cardAngle: 0.8,
    detailAngle: 0.8,
  },
  {
    id: "spike-protein",
    articleMatch: { categories: ["mien-dich"], tags: ["vi-sinh-vat"] },
    group: "molecules",
    geometry: "sourced",
    motion: "brownian",
    href: "/micro-world/spike-protein",
    status: "live",
    name: "Gai spike SARS-CoV-2",
    nameEn: "SARS-CoV-2 spike",
    scale: "~20 nm",
    scaleEn: "~20 nm",
    blurb:
      "Gai của virus SARS-CoV-2 — 'chìa khóa' bám thụ thể ACE2 để xâm nhập tế bào; mô hình có đúng 1 trong 3 RBD đang dựng lên.",
    blurbEn:
      "The SARS-CoV-2 spike — the 'key' that grips the ACE2 receptor to enter cells; in this model exactly one of its three RBDs is up.",
    image: assetUrl("explore/spike-protein.jpg"),
    color: "#fb923c",
  },
  {
    id: "ribosome",
    articleMatch: { categories: ["te-bao-va-phan-tu"], tags: ["dna"] },
    group: "molecules",
    geometry: "sourced",
    motion: "brownian",
    href: "/micro-world/ribosome",
    status: "live",
    name: "Ribosome 70S (vi khuẩn)",
    nameEn: "Ribosome 70S (bacterial)",
    scale: "~20–25 nm",
    scaleEn: "~20–25 nm",
    blurb:
      "Cỗ máy dịch mã đọc mRNA chép từ DNA (xem thẻ DNA) để lắp ráp protein — chụp giữa ca, với một tRNA đang nằm ở vị trí P.",
    blurbEn:
      "The translation machine that reads mRNA copied from DNA (see the DNA card) to build proteins — caught mid-shift, with a tRNA in its P site.",
    image: assetUrl("explore/ribosome.jpg"),
    color: "#2dd4bf",
  },
  {
    id: "atp-synthase",
    articleMatch: { categories: ["te-bao-va-phan-tu"], tags: [] },
    group: "molecules",
    geometry: "sourced",
    motion: "brownian",
    href: "/micro-world/atp-synthase",
    status: "live",
    name: "ATP synthase",
    nameEn: "ATP synthase",
    scale: "~20 nm",
    scaleEn: "~20 nm",
    blurb:
      "Động cơ quay nano trong ti thể (xem bào quan ti thể ở thẻ Tế bào động vật): proton chảy qua làm quay trục, ép ADP thành ATP.",
    blurbEn:
      "The rotary nano-motor in mitochondria (see the mitochondrion on the Animal cell card): flowing protons spin its shaft, pressing ADP into ATP.",
    image: assetUrl("explore/atp-synthase.jpg"),
    color: "#a3e635",
  },
  {
    id: "nucleosome",
    articleMatch: { categories: [], tags: ["dna"] },
    group: "molecules",
    geometry: "sourced",
    motion: "brownian",
    href: "/micro-world/nucleosome",
    status: "live",
    name: "Nucleosome",
    nameEn: "Nucleosome",
    scale: "~11 nm",
    scaleEn: "~11 nm",
    blurb:
      "147 cặp base DNA quấn 1,65 vòng quanh lõi 8 histone — cấp cuộn đầu tiên giúp DNA (xem thẻ DNA) gọn vào trong nhân.",
    blurbEn:
      "147 base pairs of DNA wrapped 1.65 turns around an 8-histone core — the first coiling level that packs DNA (see the DNA card) into the nucleus.",
    image: assetUrl("explore/nucleosome.jpg"),
    color: "#818cf8",
  },
  {
    id: "astrocyte",
    articleMatch: { categories: [], tags: ["nao-bo"] },
    group: "nervous-sensory",
    geometry: "sourced",
    motion: "still",
    href: "/micro-world/astrocyte",
    status: "live",
    name: "Tế bào sao",
    nameEn: "Astrocyte",
    scale: "~68 µm",
    scaleEn: "~68 µm",
    blurb:
      "Tế bào đệm nhiều nhất ở não: chống đỡ, nuôi dưỡng nơron và góp phần giữ hàng rào máu–não. Hình dạng truy vết từ một tế bào chuột thật.",
    blurbEn:
      "The brain's most abundant glial cell: it supports and feeds neurons and helps guard the blood–brain barrier. Traced from a real mouse cell.",
    image: assetUrl("explore/astrocyte.jpg"),
    color: "#6b7aff",
  },
  {
    id: "oligodendrocyte",
    articleMatch: { categories: [], tags: ["nao-bo"] },
    group: "nervous-sensory",
    geometry: "sourced",
    motion: "still",
    href: "/micro-world/oligodendrocyte",
    status: "live",
    name: "Tế bào ít nhánh",
    nameEn: "Oligodendrocyte",
    scale: "~59 µm",
    scaleEn: "~59 µm",
    blurb:
      "Tế bào tạo bao myelin cách điện cho sợi trục ở não và tuỷ sống. Mô hình là tế bào tiền thân của nó, truy vết 3D từ lát hải mã chuột.",
    blurbEn:
      "The cell that builds insulating myelin sheaths around axons in the brain and spinal cord. The model shows its precursor cell, traced in 3D from a rat hippocampus slice.",
    image: assetUrl("explore/oligodendrocyte.jpg"),
    color: "#46d17c",
  },
  {
    id: "plant-cell",
    group: "plants-photosynthesis",
    geometry: "sourced",
    motion: "still",
    href: "/micro-world/plant-cell",
    status: "live",
    name: "Tế bào thực vật",
    nameEn: "Plant Cell",
    scale: "~10–100 µm",
    scaleEn: "~10–100 µm",
    blurb:
      "Tế bào của cây xanh với đầy đủ bào quan: nhân nép trong lưới nội chất, các lục lạp chứa chồng grana, không bào trung tâm khổng lồ và bộ máy Golgi — bấm vào từng phần để xem.",
    blurbEn:
      "A green plant's cell with its full organelle set: the nucleus nestled in the endoplasmic reticulum, chloroplasts full of grana stacks, a giant central vacuole and the Golgi apparatus — click each part to explore.",
    image: assetUrl("explore/plant-cell.jpg"),
    color: "#86b04c",
  },
  {
    id: "chloroplast",
    group: "plants-photosynthesis",
    geometry: "sourced",
    motion: "still",
    href: "/micro-world/chloroplast",
    status: "live",
    name: "Lục lạp",
    nameEn: "Chloroplast",
    scale: "~2–10 µm",
    scaleEn: "~2–10 µm",
    blurb:
      "Bào quan quang hợp tách ra khỏi tế bào: một vỏ màng kép được bổ mở, bên trong là các chồng đĩa thylakoid (grana) — nơi ánh sáng được thu giữ.",
    blurbEn:
      "The photosynthesis organelle on its own: a double-membrane envelope cut open to reveal stacks of thylakoid discs (grana) — where light is captured.",
    image: assetUrl("explore/chloroplast.jpg"),
    color: "#1f9d63",
  },
  {
    id: "guard-cells",
    group: "plants-photosynthesis",
    geometry: "schematic",
    motion: "still",
    href: "/micro-world/guard-cells",
    status: "live",
    name: "Tế bào khí khổng",
    nameEn: "Guard Cells & Stomata",
    scale: "cặp dài ~20–50 µm",
    scaleEn: "pair ~20–50 µm long",
    blurb:
      "Hai tế bào hình hạt đậu làm cánh cửa của lá: trương nước thì cong ra mở lỗ cho CO2 vào, mất nước thì khép lại giữ ẩm — lục lạp, không bào và nhân hiện rõ bên trong. Mô hình sơ đồ do Sciencepedia tự dựng.",
    blurbEn:
      "Two kidney-shaped cells working as the leaf's doorway: swollen with water they bow apart to let CO2 in, dried out they close to save moisture — chloroplasts, vacuoles and nuclei visible inside. Schematic model built by Sciencepedia.",
    image: assetUrl("explore/guard-cells-v2.jpg"),
    color: "#65a30d",
  },
  {
    id: "pollen-grain",
    group: "plants-photosynthesis",
    geometry: "schematic",
    motion: "still",
    href: "/micro-world/pollen-grain",
    status: "live",
    name: "Hạt phấn",
    nameEn: "Pollen Grain",
    scale: "~25–50 µm",
    scaleEn: "~25–50 µm",
    blurb:
      "Viên nang bọc giáp gai chở các tế bào đực của cây: vỏ exine cứng gần như không phân huỷ, ba rãnh khẩu độ, và hai tế bào bên trong sẵn sàng mọc ống phấn. Dạng chung có gai ba rãnh, mô hình sơ đồ do Sciencepedia tự dựng.",
    blurbEn:
      "A spiky armoured capsule carrying the plant's male cells: a near-indestructible exine wall, three aperture furrows, and two cells inside ready to grow the pollen tube. A generic spiky three-furrowed type; schematic model built by Sciencepedia.",
    image: assetUrl("explore/pollen-grain.jpg"),
    color: "#ca8a04",
  },
  {
    id: "xylem-vessel",
    group: "plants-photosynthesis",
    geometry: "schematic",
    motion: "still",
    href: "/micro-world/xylem-vessel",
    status: "live",
    name: "Mạch gỗ",
    nameEn: "Xylem Vessel",
    scale: "rộng ~20–100 µm",
    scaleEn: "~20–100 µm wide",
    blurb:
      "Đường ống dựng từ những tế bào đã chết: các yếu tố mạch rỗng xếp chồng, đĩa thủng cho nước đi thẳng, thành hoá gỗ cứng và lỗ viền cho nước lách sang mạch bên. Mô hình sơ đồ do Sciencepedia tự dựng.",
    blurbEn:
      "A pipeline built from dead cells: hollow vessel elements stacked end to end, a perforation plate letting water straight through, lignified walls and bordered pits for sideways detours. Schematic model built by Sciencepedia.",
    image: assetUrl("explore/xylem-vessel-v2.jpg"),
    color: "#b45309",
  },
  {
    id: "root-hair-cell",
    group: "plants-photosynthesis",
    geometry: "schematic",
    motion: "still",
    href: "/micro-world/root-hair-cell",
    status: "live",
    name: "Lông hút rễ",
    nameEn: "Root Hair Cell",
    scale: "lông dài tới ~1 mm",
    scaleEn: "hair up to ~1 mm long",
    blurb:
      "Một tế bào vươn dài thành ống hút: lông mảnh len giữa hạt đất hút nước và muối khoáng, không bào vươn vào tận lông, ti thể cấp năng lượng — và không hề có lục lạp dưới đất tối. Mô hình sơ đồ do Sciencepedia tự dựng.",
    blurbEn:
      "One cell stretched into a drinking straw: a thin hair threading between soil particles to absorb water and minerals, vacuole reaching into the hair, mitochondria supplying power — and no chloroplast at all in the dark soil. Schematic model built by Sciencepedia.",
    image: assetUrl("explore/root-hair-cell-v2.jpg"),
    color: "#84cc16",
  },
  {
    id: "chlamydomonas",
    group: "plants-photosynthesis",
    geometry: "schematic",
    motion: "breathing",
    href: "/micro-world/chlamydomonas",
    status: "live",
    name: "Tảo lục Chlamydomonas",
    nameEn: "Chlamydomonas",
    scale: "dài ~10 µm",
    scaleEn: "~10 µm long",
    blurb:
      "Kẻ bơi một tế bào với chiếc chén xanh bên trong: hai roi quẫy như bơi ếch, lục lạp hình chén ôm thể pyrenoid, và điểm mắt đỏ cam giúp nó lái về phía sáng. Mô hình sơ đồ do Sciencepedia tự dựng.",
    blurbEn:
      "A one-celled swimmer with a cup of green inside: two flagella beating breaststroke, a cup-shaped chloroplast cradling its pyrenoid, and an orange-red eyespot to steer by. Schematic model built by Sciencepedia.",
    image: assetUrl("explore/chlamydomonas-v2.jpg"),
    color: "#059669",
  },
  {
    id: "cyanobacterium",
    group: "plants-photosynthesis",
    geometry: "schematic",
    motion: "breathing",
    href: "/micro-world/cyanobacterium",
    status: "live",
    name: "Vi khuẩn lam",
    nameEn: "Cyanobacterium",
    scale: "tế bào ~2–10 µm",
    scaleEn: "cells ~2–10 µm",
    blurb:
      "Quang hợp không lục lạp — và không nhân: sợi hạt chuỗi trong bao nhầy, màng thylakoid nằm tự do trong bào tương, vùng nhân phân tán, và dị bào chuyên cố định đạm. Mô hình sơ đồ do Sciencepedia tự dựng.",
    blurbEn:
      "Photosynthesis with no chloroplast — and no nucleus: a beaded filament in a jelly sheath, thylakoid membranes loose in the cytoplasm, a diffuse nucleoid, and a heterocyst specialising in nitrogen fixation. Schematic model built by Sciencepedia.",
    image: assetUrl("explore/cyanobacterium-v2.jpg"),
    color: "#0891b2",
  },
  {
    id: "bacterium",
    articleMatch: { categories: ["mien-dich"], tags: ["vi-sinh-vat"] },
    group: "microbes-viruses",
    geometry: "sourced",
    motion: "brownian",
    href: "/micro-world/bacterium",
    status: "live",
    name: "Vi khuẩn",
    nameEn: "Bacterium",
    scale: "~1–3 µm",
    scaleEn: "~1–3 µm",
    blurb:
      "Một trực khuẩn bổ dọc: không có nhân màng bao — ADN cuộn thành vùng nhân ở giữa, ribosome rải khắp bào tương, bên ngoài là vỏ tế bào, hàng trăm lông nhung và một chiếc roi bơi.",
    blurbEn:
      "A rod bacterium sliced lengthwise: no membrane-bound nucleus — its DNA is coiled into a central nucleoid, ribosomes fill the cytoplasm, and outside sit the cell envelope, hundreds of pili and a swimming flagellum.",
    image: assetUrl("explore/bacterium.jpg"),
    color: "#ca8a04",
  },
  {
    id: "herpes-simplex-virus",
    articleMatch: { categories: ["mien-dich"], tags: ["vi-sinh-vat"] },
    group: "microbes-viruses",
    geometry: "sourced",
    motion: "brownian",
    href: "/micro-world/herpes-simplex-virus",
    status: "live",
    name: "Virus herpes simplex",
    nameEn: "Herpes Simplex Virus",
    scale: "~150–200 nm",
    scaleEn: "~150–200 nm",
    blurb:
      "Hạt virus herpes simplex bổ đôi: capsid protein ở lõi, lớp tegument đệm, màng bao và các gai glycoprotein gB, gD, gH–gL — virus không phải là tế bào sống.",
    blurbEn:
      "A herpes simplex virus particle cut in half: a protein capsid at the core, the tegument layer, an envelope and gB, gD and gH–gL glycoprotein spikes — a virus is not a living cell.",
    image: assetUrl("explore/herpes-simplex-virus.jpg"),
    color: "#e07856",
    cardAngle: 0.7,
    detailAngle: 0.7,
  },
  {
    id: "dendritic-cell",
    articleMatch: { categories: ["mien-dich"], tags: ["vi-sinh-vat"] },
    group: "blood-immunity",
    geometry: "schematic",
    motion: "breathing",
    href: "/micro-world/dendritic-cell",
    status: "live",
    name: "Tế bào tua",
    nameEn: "Dendritic Cell",
    scale: "~10–15 µm",
    scaleEn: "~10–15 µm",
    blurb:
      "Lính gác trình diện kháng nguyên: tua dài thu thập mảnh mầm bệnh, phân tử MHC trên đầu tua kẹp mảnh đó trình cho tế bào T. Mô hình sơ đồ do Sciencepedia tự dựng.",
    blurbEn:
      "The antigen-presenting sentry: long dendrites collect pathogen fragments, and MHC molecules at their tips grip each fragment to show T cells. Schematic model built by Sciencepedia.",
    image: assetUrl("explore/dendritic-cell.jpg"),
    color: "#0e7490",
  },
  {
    id: "mast-cell",
    articleMatch: { categories: ["mien-dich"], tags: ["vi-sinh-vat"] },
    group: "blood-immunity",
    geometry: "schematic",
    motion: "breathing",
    href: "/micro-world/mast-cell",
    status: "live",
    name: "Tế bào mast",
    nameEn: "Mast Cell",
    scale: "~10–20 µm",
    scaleEn: "~10–20 µm",
    blurb:
      "Quả mìn histamine trong mô: hàng trăm hạt tím sẵn sàng phóng ra gây viêm và dị ứng, thụ thể IgE trên màng chờ kháng nguyên chạm ngòi. Mô hình sơ đồ do Sciencepedia tự dựng.",
    blurbEn:
      "A histamine landmine in the tissues: hundreds of purple granules ready to discharge and drive inflammation and allergy, IgE receptors on the membrane waiting for antigen to pull the trigger. Schematic model built by Sciencepedia.",
    image: assetUrl("explore/mast-cell.jpg"),
    color: "#a21caf",
  },
  {
    id: "osteoblast",
    group: "muscle-bone-reproduction",
    geometry: "schematic",
    motion: "still",
    href: "/micro-world/osteoblast",
    status: "live",
    name: "Nguyên bào xương",
    nameEn: "Osteoblast",
    scale: "~15–30 µm",
    scaleEn: "~15–30 µm",
    blurb:
      "Tế bào thợ xây của xương: ngồi trên bề mặt xương tiết osteoid giàu collagen, lớp osteoid cứng dần thành chất nền xương khoáng hoá. Mô hình sơ đồ do Sciencepedia tự dựng.",
    blurbEn:
      "Bone's builder cell: it sits on the bone surface secreting collagen-rich osteoid, which gradually hardens into mineralised bone matrix. Schematic model built by Sciencepedia.",
    image: assetUrl("explore/osteoblast.jpg"),
    color: "#0369a1",
  },
  {
    id: "chlorophyll-a",
    group: "molecules",
    geometry: "sourced",
    motion: "brownian",
    href: "/micro-world/chlorophyll-a",
    status: "live",
    name: "Diệp lục a",
    nameEn: "Chlorophyll a",
    scale: "~2–3 nm",
    scaleEn: "~2–3 nm",
    blurb:
      "Phân tử sắc tố làm lá có màu xanh: một vòng porphyrin giữ ion magie ở trung tâm, hấp thụ ánh sáng xanh dương và đỏ để phục vụ quang hợp.",
    blurbEn:
      "The pigment molecule that makes leaves green: a porphyrin ring holding a magnesium ion at its centre, absorbing blue and red light for photosynthesis.",
    image: assetUrl("explore/chlorophyll-a.jpg"),
    color: "#43a047",
  },
];

export function microModelById(id: string): MicroModel | undefined {
  return MICRO_MODELS.find((m) => m.id === id);
}

/**
 * Trạm thang bậc (lib/scale-chain.ts) mà thẻ hành trình cuối trang chi
 * tiết phải ghi cho một mô hình. Nhóm phân tử (2–25 nm: DNA, hemoglobin,
 * ribosome…) thuộc trạm DNA (2 nm) — trước 2026-12-15 mọi trang trừ DNA
 * đều bị ghi trạm Tế bào (10 µm), lệch ba bậc độ lớn. Các nhóm còn lại
 * là tế bào/cấu trúc cỡ µm nên trạm Tế bào đúng; virus herpes
 * (150–200 nm) nằm giữa hai trạm trên thang log (điểm giữa hình học của
 * 2 nm và 10 µm là ~141 nm) nên vẫn ở phía Tế bào. Mô hình lạ (không
 * có trong registry) trả "cell" — trang chi tiết chỉ render cho id có
 * thật nên nhánh này chỉ là lưới an toàn.
 */
export function microModelStation(id: string): "dna" | "cell" {
  return microModelById(id)?.group === "molecules" ? "dna" : "cell";
}

/**
 * Tám nhóm chủ đề của hub (bố cục Linh duyệt qua mockup 2026-12-07).
 * `modelIds` chốt cả THÀNH VIÊN lẫn THỨ TỰ trong nhóm — trang hub vẽ
 * theo danh sách này chứ không theo thứ tự phẳng của MICRO_MODELS (thứ
 * tự phẳng là thứ tự thêm vào qua các vòng, không còn ý nghĩa hiển thị).
 * Mọi mô hình phải thuộc đúng một nhóm ("animal-cell" đứng đầu nhóm
 * Bào quan với huy hiệu nổi bật, không còn là thẻ mở đầu đứng riêng):
 * khối kiểm tra dưới đây (chỉ chạy ngoài production) sẽ nổ ngay khi một
 * mô hình mới bị quên xếp nhóm hoặc bị xếp trùng.
 */
export type MicroGroup = {
  id: MicroGroupId;
  name: string;
  nameEn: string;
  description: string;
  descriptionEn: string;
  /** Dải kích thước đặc trưng của cả nhóm, hiện ở chip trên header nhóm */
  range: string;
  rangeEn: string;
  modelIds: string[];
};

export const MICRO_GROUPS: MicroGroup[] = [
  {
    id: "organelles",
    name: "Bào quan",
    nameEn: "Organelles",
    description:
      "Tế bào động vật nguyên vẹn, rồi các cỗ máy bên trong nó tách riêng để xem kỹ — sáu mô hình sơ đồ do Sciencepedia tự dựng",
    descriptionEn:
      "The whole animal cell, then the machines inside it shown on their own — six schematic models built by Sciencepedia",
    range: "~25 nm–30 µm",
    rangeEn: "~25 nm–30 µm",
    modelIds: [
      "animal-cell",
      "mitochondrion",
      "cell-nucleus",
      "golgi-apparatus",
      "ribosome-80s",
      "endoplasmic-reticulum",
      "lysosome",
    ],
  },
  {
    id: "blood-immunity",
    name: "Máu & miễn dịch",
    nameEn: "Blood & Immunity",
    description:
      "Các tế bào lưu thông trong máu và lực lượng phòng thủ của cơ thể",
    descriptionEn: "The cells circulating in blood and the body's defence force",
    range: "~2–30 µm",
    rangeEn: "~2–30 µm",
    modelIds: [
      "red-blood-cell",
      "platelet",
      "white-blood-cell",
      "lymphocyte",
      "monocyte",
      "eosinophil",
      "basophil",
      "macrophage",
      "dendritic-cell",
      "mast-cell",
    ],
  },
  {
    id: "nervous-sensory",
    name: "Thần kinh & cảm giác",
    nameEn: "Nervous & Sensory",
    description: "Tế bào truyền và xử lý tín hiệu điện",
    descriptionEn: "Cells that transmit and process electrical signals",
    range: "~5 µm–1 m",
    rangeEn: "~5 µm–1 m",
    modelIds: [
      "neuron",
      "astrocyte",
      "oligodendrocyte",
      "rod-cell",
      "cone-cell",
      "schwann-cell",
      "microglia",
    ],
  },
  {
    id: "muscle-bone-reproduction",
    name: "Cơ, xương & sinh sản",
    nameEn: "Muscle, Bone & Reproduction",
    description: "Tế bào tạo chuyển động, chống đỡ và duy trì nòi giống",
    descriptionEn: "Cells for movement, support and reproduction",
    range: "~10 µm–30 cm",
    rangeEn: "~10 µm–30 cm",
    modelIds: [
      "cardiac-muscle",
      "skeletal-muscle",
      "smooth-muscle",
      "osteocyte",
      "osteoblast",
      "sperm",
      "egg-cell",
    ],
  },
  {
    id: "connective-epithelium",
    name: "Mô liên kết & biểu mô",
    nameEn: "Connective Tissue & Epithelium",
    description:
      "Tế bào dự trữ, nâng đỡ và lót bảo vệ các bề mặt của cơ thể — cả ba mô hình sơ đồ do Sciencepedia tự dựng",
    descriptionEn:
      "Cells that store, support and line the body's surfaces — all three schematic models built by Sciencepedia",
    range: "~20–100 µm",
    rangeEn: "~20–100 µm",
    modelIds: ["adipocyte", "goblet-cell", "endothelial-cell"],
  },
  {
    id: "plants-photosynthesis",
    name: "Thực vật & quang hợp",
    nameEn: "Plants & Photosynthesis",
    description:
      "Tế bào của cây xanh, bào quan biến ánh sáng thành thức ăn và họ hàng quang hợp của chúng — sáu mô hình sơ đồ do Sciencepedia tự dựng",
    descriptionEn:
      "The cells of green plants, the organelle that turns light into food and their photosynthetic relatives — six schematic models built by Sciencepedia",
    range: "~2 µm–hàng mét",
    rangeEn: "~2 µm–metres",
    modelIds: [
      "plant-cell",
      "chloroplast",
      "guard-cells",
      "pollen-grain",
      "xylem-vessel",
      "root-hair-cell",
      "chlamydomonas",
      "cyanobacterium",
    ],
  },
  {
    id: "microbes-viruses",
    name: "Vi sinh vật & virus",
    nameEn: "Microbes & Viruses",
    description:
      "Vi khuẩn là tế bào sống đơn bào; virus không phải tế bào sống — chúng chỉ là hạt mang vật chất di truyền trong vỏ protein.",
    descriptionEn:
      "Bacteria are single-celled living organisms; viruses are not living cells — just particles carrying genetic material in a protein shell.",
    range: "~0,15–3 µm",
    rangeEn: "~0.15–3 µm",
    modelIds: ["bacterium", "herpes-simplex-virus"],
  },
  {
    id: "molecules",
    name: "Phân tử & cỗ máy phân tử",
    nameEn: "Molecules & Molecular Machines",
    description: "Đáy của bậc thang kích thước: nơi hoá học trở thành sự sống",
    descriptionEn: "The bottom of the size ladder: where chemistry becomes life",
    range: "~2–25 nm",
    rangeEn: "~2–25 nm",
    modelIds: [
      "dna",
      "nucleosome",
      "ribosome",
      "atp-synthase",
      "chlorophyll-a",
      "hemoglobin",
      "insulin",
      "antibody",
      "spike-protein",
    ],
  },
];

/** Các mô hình của một nhóm, theo đúng thứ tự trong `modelIds`. */
export function microModelsInGroup(group: MicroGroup): MicroModel[] {
  return group.modelIds
    .map((id) => microModelById(id))
    .filter((m): m is MicroModel => m !== undefined);
}

if (process.env.NODE_ENV !== "production") {
  const seen = new Map<string, MicroGroupId>();
  for (const group of MICRO_GROUPS) {
    for (const id of group.modelIds) {
      if (seen.has(id)) {
        throw new Error(
          `micro-world: mô hình "${id}" thuộc hai nhóm "${seen.get(id)}" và "${group.id}"`,
        );
      }
      seen.set(id, group.id);
      const model = microModelById(id);
      if (!model) {
        throw new Error(`micro-world: nhóm "${group.id}" chứa id lạ "${id}"`);
      }
      if (model.group !== group.id) {
        throw new Error(
          `micro-world: mô hình "${id}" khai group="${model.group}" nhưng nằm trong modelIds của "${group.id}"`,
        );
      }
    }
  }
  for (const model of MICRO_MODELS) {
    if (!seen.has(model.id)) {
      throw new Error(
        `micro-world: mô hình "${model.id}" chưa được xếp vào nhóm nào`,
      );
    }
  }
  if (MICRO_GROUPS[0]?.modelIds[0] !== "animal-cell") {
    throw new Error(
      'micro-world: "animal-cell" phải đứng đầu nhóm Bào quan (thẻ nổi bật của thư viện)',
    );
  }
}

/**
 * Thư mục ảnh nền thẻ hub trên R2, mỗi mô hình một tệp `<id>.webp`. Ảnh chụp từ
 * chính lớp 3D của thẻ (`scripts/bake-micro-cards.mjs`) để hai lớp trùng khít;
 * `image` ở từng mô hình là ảnh giới thiệu, khung nhìn khác, không dùng ở đây.
 */
export const MICRO_CARD_POSTERS = "explore/micro-cards-v1";
