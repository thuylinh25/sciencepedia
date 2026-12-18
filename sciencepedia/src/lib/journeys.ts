/**
 * Hành trình khám phá + bản đồ "đi tiếp đâu" của Thế giới vi mô (audit
 * H5 — dẫn đường, KHÔNG phải tiến trình học kiểu quiz/huy hiệu mà chủ
 * sở hữu đã gỡ ở Bảng tuần hoàn và Earth Climate).
 *
 * Hành trình là các chuỗi tuyển chọn tay bài viết → công cụ → bài viết.
 * Bước bài viết chỉ mang `slug`: trang hiển thị tự lọc qua
 * `getPublishedArticleTitles`, bài bị gỡ thì bước tự biến mất (cùng quy
 * tắc với link bài ở nhân tế bào động vật). Ba slug dưới đây đã kiểm
 * chứng đang xuất bản trên production 2026-12-08 (có trong sitemap).
 *
 * `MODEL_EDGES` là đồ thị nhẹ có kiểu thay cho bản đồ tĩnh
 * `NEXT_BY_MODEL` cũ (kiểm toán kiến trúc 2026-12-14, P3): đang xem mô
 * hình này thì ba mô hình "họ hàng" đáng xem tiếp là gì — ưu tiên cùng
 * nhóm chủ đề, bước cuối thường bắc cầu sang nhóm kề. Thứ tự cạnh
 * trong mảng LÀ thứ tự hiển thị; đổi thứ tự là đổi hành trình.
 */

export type JourneyStep =
  | { kind: "model"; modelId: string }
  | { kind: "article"; slug: string }
  | { kind: "tool"; href: string };

export type Journey = {
  id: string;
  title: { vi: string; en: string };
  steps: JourneyStep[];
};

export const JOURNEYS: Journey[] = [
  {
    id: "cell-to-body",
    title: { vi: "Từ tế bào đến cơ thể", en: "From a cell to a body" },
    steps: [
      { kind: "model", modelId: "animal-cell" },
      {
        kind: "article",
        slug: "khi-te-bao-goc-quen-minh-la-ai-khung-hoang-danh-tinh-o-cap-do-phan-tu",
      },
      { kind: "model", modelId: "neuron" },
      { kind: "tool", href: "/human-atlas" },
    ],
  },
  {
    id: "blood-and-immunity",
    title: { vi: "Máu và hệ miễn dịch", en: "Blood and the immune system" },
    steps: [
      { kind: "model", modelId: "red-blood-cell" },
      { kind: "model", modelId: "white-blood-cell" },
      {
        kind: "article",
        slug: "he-mien-dich-nhan-dien-mot-virus-bang-cach-nao",
      },
      { kind: "model", modelId: "antibody" },
    ],
  },
  {
    id: "blueprint-of-life",
    title: {
      vi: "Bản thiết kế của sự sống",
      en: "The shared blueprint of life",
    },
    steps: [
      { kind: "tool", href: "/periodic-table" },
      { kind: "model", modelId: "dna" },
      {
        kind: "article",
        slug: "ban-thiet-ke-chung-cua-su-song-vi-sao-cac-loai-dong-vat-co-cau-tao-giong-nhau",
      },
      { kind: "model", modelId: "ribosome" },
    ],
  },
  {
    id: "photosynthesis",
    title: {
      vi: "Từ lá cây đến phân tử diệp lục",
      en: "From a leaf cell to the chlorophyll molecule",
    },
    steps: [
      { kind: "model", modelId: "plant-cell" },
      { kind: "model", modelId: "chloroplast" },
      { kind: "model", modelId: "chlorophyll-a" },
      { kind: "model", modelId: "atp-synthase" },
    ],
  },
  {
    id: "microbes-and-viruses",
    title: {
      vi: "Vi khuẩn, virus và hệ miễn dịch",
      en: "Bacteria, viruses and the immune system",
    },
    steps: [
      { kind: "model", modelId: "bacterium" },
      { kind: "model", modelId: "herpes-simplex-virus" },
      { kind: "model", modelId: "spike-protein" },
      { kind: "model", modelId: "antibody" },
    ],
  },
];

/**
 * Loại cạnh ĐIỀU HƯỚNG giữa hai mô hình — không phải quan hệ sinh học.
 * Quan hệ ngữ nghĩa (PART_OF, IS_A…) thuộc bảng `Relationship` trong
 * CSDL và chỉ khai được khi cả hai đầu đã có entity thật (xem
 * `entitySlug` ở `micro-world.ts`); gán nhãn sinh học cho cạnh điều
 * hướng ở đây là trộn hai lớp nghĩa vào một trường.
 *
 * - `same-topic`: đích cùng nhóm chủ đề trên hub (`MicroModel.group`).
 * - `bridge`: đích ở nhóm khác — bước bắc cầu sang chủ đề khác.
 *
 * Test `journeys.test.ts` khoá tính nhất quán nhãn ↔ nhóm, nên đổi
 * nhóm của một mô hình mà quên sửa nhãn cạnh sẽ đỏ ngay trong CI.
 */
export type ModelEdgeRel = "same-topic" | "bridge";

export type ModelEdge = {
  from: string;
  to: string;
  rel: ModelEdgeRel;
};

export const MODEL_EDGES: ModelEdge[] = [
  { from: "animal-cell", to: "plant-cell", rel: "bridge" },
  { from: "animal-cell", to: "red-blood-cell", rel: "bridge" },
  { from: "animal-cell", to: "dna", rel: "bridge" },
  { from: "red-blood-cell", to: "hemoglobin", rel: "bridge" },
  { from: "red-blood-cell", to: "platelet", rel: "same-topic" },
  { from: "red-blood-cell", to: "white-blood-cell", rel: "same-topic" },
  { from: "white-blood-cell", to: "lymphocyte", rel: "same-topic" },
  { from: "white-blood-cell", to: "macrophage", rel: "same-topic" },
  { from: "white-blood-cell", to: "antibody", rel: "bridge" },
  { from: "platelet", to: "red-blood-cell", rel: "same-topic" },
  { from: "platelet", to: "white-blood-cell", rel: "same-topic" },
  { from: "platelet", to: "hemoglobin", rel: "bridge" },
  { from: "lymphocyte", to: "antibody", rel: "bridge" },
  { from: "lymphocyte", to: "macrophage", rel: "same-topic" },
  { from: "lymphocyte", to: "white-blood-cell", rel: "same-topic" },
  { from: "monocyte", to: "macrophage", rel: "same-topic" },
  { from: "monocyte", to: "white-blood-cell", rel: "same-topic" },
  { from: "monocyte", to: "lymphocyte", rel: "same-topic" },
  { from: "eosinophil", to: "white-blood-cell", rel: "same-topic" },
  { from: "eosinophil", to: "basophil", rel: "same-topic" },
  { from: "eosinophil", to: "lymphocyte", rel: "same-topic" },
  { from: "basophil", to: "eosinophil", rel: "same-topic" },
  { from: "basophil", to: "white-blood-cell", rel: "same-topic" },
  { from: "basophil", to: "platelet", rel: "same-topic" },
  { from: "macrophage", to: "bacterium", rel: "bridge" },
  { from: "macrophage", to: "lymphocyte", rel: "same-topic" },
  { from: "macrophage", to: "monocyte", rel: "same-topic" },
  { from: "neuron", to: "astrocyte", rel: "same-topic" },
  { from: "neuron", to: "oligodendrocyte", rel: "same-topic" },
  { from: "neuron", to: "rod-cell", rel: "same-topic" },
  { from: "astrocyte", to: "neuron", rel: "same-topic" },
  { from: "astrocyte", to: "oligodendrocyte", rel: "same-topic" },
  { from: "astrocyte", to: "rod-cell", rel: "same-topic" },
  { from: "oligodendrocyte", to: "neuron", rel: "same-topic" },
  { from: "oligodendrocyte", to: "astrocyte", rel: "same-topic" },
  { from: "oligodendrocyte", to: "rod-cell", rel: "same-topic" },
  { from: "rod-cell", to: "neuron", rel: "same-topic" },
  { from: "rod-cell", to: "astrocyte", rel: "same-topic" },
  { from: "rod-cell", to: "egg-cell", rel: "bridge" },
  { from: "cone-cell", to: "rod-cell", rel: "same-topic" },
  { from: "cone-cell", to: "neuron", rel: "same-topic" },
  { from: "cone-cell", to: "astrocyte", rel: "same-topic" },
  { from: "schwann-cell", to: "neuron", rel: "same-topic" },
  { from: "schwann-cell", to: "oligodendrocyte", rel: "same-topic" },
  { from: "schwann-cell", to: "astrocyte", rel: "same-topic" },
  { from: "microglia", to: "astrocyte", rel: "same-topic" },
  { from: "microglia", to: "macrophage", rel: "bridge" },
  { from: "microglia", to: "neuron", rel: "same-topic" },
  { from: "cardiac-muscle", to: "skeletal-muscle", rel: "same-topic" },
  { from: "cardiac-muscle", to: "smooth-muscle", rel: "same-topic" },
  { from: "cardiac-muscle", to: "hemoglobin", rel: "bridge" },
  { from: "skeletal-muscle", to: "cardiac-muscle", rel: "same-topic" },
  { from: "skeletal-muscle", to: "smooth-muscle", rel: "same-topic" },
  { from: "skeletal-muscle", to: "osteocyte", rel: "same-topic" },
  { from: "smooth-muscle", to: "skeletal-muscle", rel: "same-topic" },
  { from: "smooth-muscle", to: "cardiac-muscle", rel: "same-topic" },
  { from: "smooth-muscle", to: "osteocyte", rel: "same-topic" },
  { from: "osteocyte", to: "skeletal-muscle", rel: "same-topic" },
  { from: "osteocyte", to: "smooth-muscle", rel: "same-topic" },
  { from: "osteocyte", to: "cardiac-muscle", rel: "same-topic" },
  { from: "sperm", to: "egg-cell", rel: "same-topic" },
  { from: "sperm", to: "dna", rel: "bridge" },
  { from: "sperm", to: "nucleosome", rel: "bridge" },
  { from: "egg-cell", to: "sperm", rel: "same-topic" },
  { from: "egg-cell", to: "dna", rel: "bridge" },
  { from: "egg-cell", to: "animal-cell", rel: "bridge" },
  { from: "adipocyte", to: "goblet-cell", rel: "same-topic" },
  { from: "adipocyte", to: "osteocyte", rel: "bridge" },
  { from: "adipocyte", to: "insulin", rel: "bridge" },
  { from: "goblet-cell", to: "adipocyte", rel: "same-topic" },
  { from: "goblet-cell", to: "bacterium", rel: "bridge" },
  { from: "goblet-cell", to: "animal-cell", rel: "bridge" },
  { from: "endothelial-cell", to: "goblet-cell", rel: "same-topic" },
  { from: "endothelial-cell", to: "red-blood-cell", rel: "bridge" },
  { from: "endothelial-cell", to: "platelet", rel: "bridge" },
  { from: "mitochondrion", to: "cell-nucleus", rel: "same-topic" },
  { from: "mitochondrion", to: "golgi-apparatus", rel: "same-topic" },
  { from: "mitochondrion", to: "animal-cell", rel: "same-topic" },
  { from: "cell-nucleus", to: "dna", rel: "bridge" },
  { from: "cell-nucleus", to: "endoplasmic-reticulum", rel: "same-topic" },
  { from: "cell-nucleus", to: "golgi-apparatus", rel: "same-topic" },
  { from: "golgi-apparatus", to: "lysosome", rel: "same-topic" },
  { from: "golgi-apparatus", to: "cell-nucleus", rel: "same-topic" },
  { from: "golgi-apparatus", to: "animal-cell", rel: "same-topic" },
  { from: "endoplasmic-reticulum", to: "golgi-apparatus", rel: "same-topic" },
  { from: "endoplasmic-reticulum", to: "ribosome-80s", rel: "same-topic" },
  { from: "endoplasmic-reticulum", to: "cell-nucleus", rel: "same-topic" },
  { from: "ribosome-80s", to: "endoplasmic-reticulum", rel: "same-topic" },
  { from: "ribosome-80s", to: "ribosome", rel: "bridge" },
  { from: "ribosome-80s", to: "dna", rel: "bridge" },
  { from: "lysosome", to: "golgi-apparatus", rel: "same-topic" },
  { from: "lysosome", to: "macrophage", rel: "bridge" },
  { from: "lysosome", to: "animal-cell", rel: "same-topic" },
  { from: "dna", to: "nucleosome", rel: "same-topic" },
  { from: "dna", to: "ribosome", rel: "same-topic" },
  { from: "dna", to: "atp-synthase", rel: "same-topic" },
  { from: "hemoglobin", to: "red-blood-cell", rel: "bridge" },
  { from: "hemoglobin", to: "chlorophyll-a", rel: "same-topic" },
  { from: "hemoglobin", to: "atp-synthase", rel: "same-topic" },
  { from: "insulin", to: "atp-synthase", rel: "same-topic" },
  { from: "insulin", to: "ribosome", rel: "same-topic" },
  { from: "insulin", to: "hemoglobin", rel: "same-topic" },
  { from: "antibody", to: "lymphocyte", rel: "bridge" },
  { from: "antibody", to: "herpes-simplex-virus", rel: "bridge" },
  { from: "antibody", to: "spike-protein", rel: "same-topic" },
  { from: "spike-protein", to: "herpes-simplex-virus", rel: "bridge" },
  { from: "spike-protein", to: "antibody", rel: "same-topic" },
  { from: "spike-protein", to: "ribosome", rel: "same-topic" },
  { from: "ribosome", to: "dna", rel: "same-topic" },
  { from: "ribosome", to: "nucleosome", rel: "same-topic" },
  { from: "ribosome", to: "atp-synthase", rel: "same-topic" },
  { from: "atp-synthase", to: "chlorophyll-a", rel: "same-topic" },
  { from: "atp-synthase", to: "ribosome", rel: "same-topic" },
  { from: "atp-synthase", to: "dna", rel: "same-topic" },
  { from: "nucleosome", to: "dna", rel: "same-topic" },
  { from: "nucleosome", to: "ribosome", rel: "same-topic" },
  { from: "nucleosome", to: "sperm", rel: "bridge" },
  { from: "plant-cell", to: "chloroplast", rel: "same-topic" },
  { from: "plant-cell", to: "animal-cell", rel: "bridge" },
  { from: "plant-cell", to: "chlorophyll-a", rel: "bridge" },
  { from: "chloroplast", to: "chlorophyll-a", rel: "bridge" },
  { from: "chloroplast", to: "plant-cell", rel: "same-topic" },
  { from: "chloroplast", to: "atp-synthase", rel: "bridge" },
  { from: "chlorophyll-a", to: "chloroplast", rel: "bridge" },
  { from: "chlorophyll-a", to: "hemoglobin", rel: "same-topic" },
  { from: "chlorophyll-a", to: "atp-synthase", rel: "same-topic" },
  { from: "guard-cells", to: "plant-cell", rel: "same-topic" },
  { from: "guard-cells", to: "chloroplast", rel: "same-topic" },
  { from: "guard-cells", to: "chlorophyll-a", rel: "bridge" },
  { from: "pollen-grain", to: "plant-cell", rel: "same-topic" },
  { from: "pollen-grain", to: "egg-cell", rel: "bridge" },
  { from: "pollen-grain", to: "sperm", rel: "bridge" },
  { from: "xylem-vessel", to: "root-hair-cell", rel: "same-topic" },
  { from: "xylem-vessel", to: "plant-cell", rel: "same-topic" },
  { from: "xylem-vessel", to: "guard-cells", rel: "same-topic" },
  { from: "root-hair-cell", to: "xylem-vessel", rel: "same-topic" },
  { from: "root-hair-cell", to: "plant-cell", rel: "same-topic" },
  { from: "root-hair-cell", to: "bacterium", rel: "bridge" },
  { from: "chlamydomonas", to: "chloroplast", rel: "same-topic" },
  { from: "chlamydomonas", to: "cyanobacterium", rel: "same-topic" },
  { from: "chlamydomonas", to: "chlorophyll-a", rel: "bridge" },
  { from: "cyanobacterium", to: "chloroplast", rel: "same-topic" },
  { from: "cyanobacterium", to: "chlamydomonas", rel: "same-topic" },
  { from: "cyanobacterium", to: "bacterium", rel: "bridge" },
  { from: "dendritic-cell", to: "lymphocyte", rel: "same-topic" },
  { from: "dendritic-cell", to: "macrophage", rel: "same-topic" },
  { from: "dendritic-cell", to: "antibody", rel: "bridge" },
  { from: "mast-cell", to: "basophil", rel: "same-topic" },
  { from: "mast-cell", to: "antibody", rel: "bridge" },
  { from: "mast-cell", to: "eosinophil", rel: "same-topic" },
  { from: "osteoblast", to: "osteocyte", rel: "same-topic" },
  { from: "osteoblast", to: "golgi-apparatus", rel: "bridge" },
  { from: "osteoblast", to: "skeletal-muscle", rel: "same-topic" },
  { from: "bacterium", to: "herpes-simplex-virus", rel: "same-topic" },
  { from: "bacterium", to: "ribosome", rel: "bridge" },
  { from: "bacterium", to: "macrophage", rel: "bridge" },
  { from: "herpes-simplex-virus", to: "spike-protein", rel: "bridge" },
  { from: "herpes-simplex-virus", to: "antibody", rel: "bridge" },
  { from: "herpes-simplex-virus", to: "bacterium", rel: "same-topic" },
];

/** Ba mô hình đáng xem tiếp từ `modelId`, đúng thứ tự cạnh đã khai. */
export function nextModelIds(modelId: string): string[] {
  return MODEL_EDGES.filter((edge) => edge.from === modelId).map(
    (edge) => edge.to,
  );
}

/**
 * Hành trình biệt hoá tế bào gốc (chủ sở hữu duyệt 2026-12-17).
 *
 * Tế bào gốc KHÔNG có một hình dạng riêng để dựng mô hình đơn — nó là
 * tế bào chưa biệt hoá; dựng một khối tròn mang tên "tế bào gốc" sẽ
 * gây hiểu lầm là một loại tế bào cố định. Thay vào đó hành trình này
 * vẽ sơ đồ (ghi nhãn rõ là sơ đồ) rồi rẽ nhánh tới các mô hình thật
 * đã có trên hub. Nhánh nào mô hình chưa live (vd tế bào mỡ/tế bào
 * đài đang dựng song song) thì giao diện tự ẩn đích đó, không link
 * chết — cùng quy tắc với bước bài viết ở trên.
 *
 * Nội dung tiềm năng/biệt hoá theo OpenStax Anatomy and Physiology
 * 2e, §3.6 "Cellular Differentiation".
 */
export type StemCellBranch = {
  id: string;
  title: { vi: string; en: string };
  /** Dòng tế bào gốc nguồn của nhánh, nói plain-language. */
  source: { vi: string; en: string };
  modelIds: string[];
};

export const STEM_CELL_JOURNEY = {
  id: "stem-cell-differentiation",
  title: {
    vi: "Hành trình biệt hoá tế bào gốc",
    en: "The stem-cell differentiation journey",
  },
  intro: {
    vi: "Tế bào gốc không có một hình dạng riêng: nó là tế bào chưa biệt hoá, nhân lớn và ít bào quan, vừa tự nhân đôi vừa có thể trở thành tế bào chuyên biệt. Sơ đồ dưới đây là hình vẽ minh hoạ, không phải mô hình một tế bào cụ thể — các nhánh dẫn tới mô hình thật trên trang này.",
    en: "A stem cell has no single shape of its own: it is an undifferentiated cell with a large nucleus and few organelles that can both renew itself and become a specialised cell. The diagram below is a labelled schematic, not a model of one specific cell — the branches lead to the real models on this page.",
  },
  potencyTitle: {
    vi: "Mức tiềm năng — khả năng tạo loại tế bào",
    en: "Potency — how many cell types a stem cell can form",
  },
  selectBranch: {
    vi: "Chọn một nhánh biệt hoá để khám phá",
    en: "Choose a differentiation branch to explore",
  },
  /** Ba chặng khái niệm chung của mọi nhánh; nguồn tế bào gốc cụ thể
   *  lấy từ `branch.source`, đích chuyên biệt là mô hình thật của nhánh. */
  stages: {
    stem: {
      title: { vi: "1 · Tế bào gốc", en: "1 · Stem cell" },
      text: {
        vi: "Vừa tự nhân đôi để giữ nguồn, vừa có thể bắt đầu biệt hoá khi nhận tín hiệu phù hợp.",
        en: "Renews itself to maintain the source, and can begin differentiating when it receives the right signals.",
      },
    },
    progenitor: {
      title: { vi: "2 · Tế bào tiền thân", en: "2 · Progenitor cell" },
      text: {
        vi: "Đã cam kết theo một dòng nhất định: tiếp tục phân chia và dần chuyên hoá, khả năng tạo loại tế bào hẹp lại.",
        en: "Committed to one lineage: it keeps dividing and gradually specialises, while the range of cell types it can form narrows.",
      },
    },
    specialized: {
      title: { vi: "3 · Tế bào chuyên biệt", en: "3 · Specialised cells" },
      text: {
        vi: "Mô hình thật thuộc nhánh này trên trang — bấm để mở:",
        en: "Real models from this branch on this page — tap to open:",
      },
    },
  },
  diagramNote: {
    vi: "Sơ đồ rút gọn cho mục đích học tập: ngoài thực tế mỗi nhánh đi qua nhiều bước trung gian và nhiều loại tế bào tiền thân khác nhau, và không phải mọi tế bào chuyên biệt đều sinh ra từ một tế bào gốc trưởng thành duy nhất — mỗi mô có nguồn tế bào gốc riêng của nó.",
    en: "A simplified diagram for learning: in reality each branch passes through many intermediate steps and several kinds of progenitor cell, and not every specialised cell arises from a single adult stem cell — each tissue has its own stem-cell source.",
  },
  potency: [
    {
      term: { vi: "Toàn năng (totipotent)", en: "Totipotent" },
      text: {
        vi: "Hợp tử và vài tế bào đầu tiên sau thụ tinh — tạo được mọi tế bào của cơ thể lẫn nhau thai.",
        en: "The zygote and the first few cells after fertilisation — can form every cell of the body and the placenta.",
      },
    },
    {
      term: { vi: "Vạn năng (pluripotent)", en: "Pluripotent" },
      text: {
        vi: "Tế bào gốc phôi — tạo được gần như mọi loại tế bào của cơ thể, nhưng một mình không thành cả cơ thể.",
        en: "Embryonic stem cells — can form nearly every cell type in the body, but cannot on their own become a whole organism.",
      },
    },
    {
      term: { vi: "Đa năng (multipotent)", en: "Multipotent" },
      text: {
        vi: "Tế bào gốc trưởng thành trong mô — chỉ tạo được một họ tế bào liên quan, như tế bào gốc tạo máu sinh ra các tế bào máu.",
        en: "Adult tissue stem cells — can form only one related family, as blood-forming stem cells produce the blood cells.",
      },
    },
  ],
  branches: [
    {
      id: "blood",
      title: { vi: "Nhánh máu & miễn dịch", en: "Blood & immunity branch" },
      source: {
        vi: "Từ tế bào gốc tạo máu trong tuỷ xương (đa năng)",
        en: "From blood-forming stem cells in the bone marrow (multipotent)",
      },
      modelIds: ["red-blood-cell", "lymphocyte", "macrophage", "platelet"],
    },
    {
      id: "nerve",
      title: { vi: "Nhánh thần kinh & cảm giác", en: "Nerve & sensory branch" },
      source: {
        vi: "Từ tế bào gốc thần kinh (đa năng)",
        en: "From neural stem cells (multipotent)",
      },
      modelIds: ["neuron", "astrocyte", "oligodendrocyte", "rod-cell", "cone-cell"],
    },
    {
      id: "muscle",
      title: { vi: "Nhánh cơ", en: "Muscle branch" },
      source: {
        vi: "Từ tế bào gốc trung mô và tế bào vệ tinh của cơ",
        en: "From mesenchymal stem cells and muscle satellite cells",
      },
      modelIds: ["skeletal-muscle", "smooth-muscle", "cardiac-muscle"],
    },
    {
      id: "bone-connective",
      title: {
        vi: "Nhánh xương & mô liên kết",
        en: "Bone, connective-tissue & vessel branch",
      },
      source: {
        vi: "Từ tế bào gốc trung mô trong tuỷ xương và tế bào tiền thân nội mô của trung bì phôi",
        en: "From mesenchymal stem cells in the bone marrow and embryonic mesoderm endothelial progenitors",
      },
      modelIds: ["osteocyte", "adipocyte", "goblet-cell", "endothelial-cell"],
    },
  ] satisfies StemCellBranch[],
  sourceNote: {
    vi: "Nguồn: OpenStax Anatomy and Physiology 2e, §3.6 Cellular Differentiation. Tiểu cầu là mảnh vỡ của tế bào nhân khổng lồ, không phải tế bào trọn vẹn.",
    en: "Source: OpenStax Anatomy and Physiology 2e, §3.6 Cellular Differentiation. Platelets are fragments of a megakaryocyte, not whole cells.",
  },
};
