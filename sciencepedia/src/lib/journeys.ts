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
 * - `bridge`: đích ở nhóm kề (hoặc thẻ mở đầu không nhóm) — bước bắc
 *   cầu sang chủ đề khác.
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
