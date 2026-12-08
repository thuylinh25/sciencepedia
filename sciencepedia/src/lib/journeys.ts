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
 * `NEXT_BY_MODEL` là bản đồ tĩnh: đang xem mô hình này thì ba mô hình
 * "họ hàng" đáng xem tiếp là gì — ưu tiên cùng nhóm chủ đề, bước cuối
 * thường bắc cầu sang nhóm kề.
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
];

export const NEXT_BY_MODEL: Record<string, string[]> = {
  "animal-cell": ["red-blood-cell", "neuron", "dna"],
  "red-blood-cell": ["hemoglobin", "platelet", "white-blood-cell"],
  "white-blood-cell": ["lymphocyte", "macrophage", "antibody"],
  platelet: ["red-blood-cell", "white-blood-cell", "hemoglobin"],
  lymphocyte: ["antibody", "macrophage", "white-blood-cell"],
  monocyte: ["macrophage", "white-blood-cell", "lymphocyte"],
  eosinophil: ["white-blood-cell", "basophil", "lymphocyte"],
  basophil: ["eosinophil", "white-blood-cell", "platelet"],
  macrophage: ["lymphocyte", "white-blood-cell", "monocyte"],
  neuron: ["astrocyte", "oligodendrocyte", "rod-cell"],
  astrocyte: ["neuron", "oligodendrocyte", "rod-cell"],
  oligodendrocyte: ["neuron", "astrocyte", "rod-cell"],
  "rod-cell": ["neuron", "astrocyte", "egg-cell"],
  "cardiac-muscle": ["skeletal-muscle", "smooth-muscle", "hemoglobin"],
  "skeletal-muscle": ["cardiac-muscle", "smooth-muscle", "osteocyte"],
  "smooth-muscle": ["skeletal-muscle", "cardiac-muscle", "osteocyte"],
  osteocyte: ["skeletal-muscle", "smooth-muscle", "cardiac-muscle"],
  sperm: ["egg-cell", "dna", "nucleosome"],
  "egg-cell": ["sperm", "dna", "animal-cell"],
  dna: ["nucleosome", "ribosome", "atp-synthase"],
  hemoglobin: ["red-blood-cell", "atp-synthase", "insulin"],
  insulin: ["atp-synthase", "ribosome", "hemoglobin"],
  antibody: ["lymphocyte", "spike-protein", "white-blood-cell"],
  "spike-protein": ["antibody", "ribosome", "macrophage"],
  ribosome: ["dna", "nucleosome", "atp-synthase"],
  "atp-synthase": ["ribosome", "insulin", "dna"],
  nucleosome: ["dna", "ribosome", "sperm"],
};
