import { MICRO_MODELS, type MicroModel } from "./micro-world";
import { SITE_TOOLS } from "./site-tools";
import type { ArticleMatchSpec } from "./related-articles";

/**
 * Chiều ngược của M7 (kiểm toán mobile 2026-12-09, Quick Win 5): trang mô
 * hình đã dẫn xuống bài viết "Đọc thêm" (`related-articles.ts`), nay cuối
 * trang BÀI VIẾT dẫn lên 1–2 công cụ/mô hình khớp chủ đề — khối "Khám phá
 * tương tác". Logic thuần, có test riêng; trang bài viết chỉ việc gọi
 * `pickRelatedTools` với danh mục + thẻ của chính bài.
 *
 * Cùng triết lý với chiều xuôi: khớp thật mới hiện. KHÔNG có danh sách dự
 * phòng chung chung — bài không khớp công cụ nào thì không có khối, thà
 * vậy còn hơn gắn công cụ lạc đề ở cuối mọi bài.
 *
 * Nguồn sự thật: nhãn/đích/icon của công cụ lấy từ `SITE_TOOLS`, điều
 * kiện khớp của mô hình lấy từ chính `articleMatch` mà mô hình đã khai
 * cho chiều xuôi trong `micro-world.ts`. Bảng `TOOL_ARTICLE_MATCH` dưới
 * đây chỉ là phán đoán biên tập về CHỦ ĐỀ của từng công cụ (như
 * `articleMatch` là phán đoán về chủ đề của mô hình) — test khoá mọi
 * href trong bảng phải tồn tại trong `SITE_TOOLS`.
 */

/** Chủ đề của một bài viết, rút từ chính bài: danh mục + thẻ. */
export type ArticleTopics = {
  /** Slug danh mục của bài (thường là danh mục tầng 2). */
  categorySlug: string;
  /** Slug danh mục cha, nếu danh mục của bài có cha. */
  parentCategorySlug?: string | null;
  tagSlugs: string[];
};

export type RelatedToolPick =
  | { kind: "tool"; href: string; tool: (typeof SITE_TOOLS)[number] }
  | { kind: "model"; href: string; model: MicroModel };

/**
 * Điều kiện khớp của từng công cụ, theo href trong `SITE_TOOLS`.
 *
 * `/zoom` cố ý KHÔNG khai: hành trình thu phóng bắc qua mọi thang bậc
 * nên không thuộc riêng chủ đề nào — khai cho nó là biến nó thành mục
 * lấp chỗ, đúng thứ triết lý khớp-thật-mới-hiện cấm. Nó đã có lối vào cố
 * định ở trang chủ và thanh hành trình.
 */
export const TOOL_ARTICLE_MATCH: Record<string, ArticleMatchSpec> = {
  "/solar-system": { categories: ["he-mat-troi", "vu-tru"], tags: [] },
  "/milky-way": { categories: ["sao-va-thien-ha", "vu-tru"], tags: [] },
  "/universe": {
    categories: ["vu-tru-hoc", "sao-va-thien-ha", "vu-tru"],
    tags: [],
  },
  "/space-map": {
    categories: ["quan-sat-bau-troi", "sao-va-thien-ha", "vu-tru"],
    tags: [],
  },
  "/night-sky": { categories: ["quan-sat-bau-troi", "vu-tru"], tags: [] },
  "/earth-live": {
    categories: ["khi-quyen-va-thoi-tiet", "trai-dat-va-khi-hau"],
    tags: [],
  },
  "/earth-climate": {
    categories: ["khi-hau-va-bien-doi", "trai-dat-va-khi-hau"],
    tags: [],
  },
  "/earth-explorer": {
    categories: ["trai-dat-va-khi-hau"],
    tags: [],
  },
  /* "/earth-intelligence" gỡ 2026-12-24 cùng registry SITE_TOOLS: bài
     viết không còn dẫn vào công cụ đã ẩn; route vẫn giữ. */
  "/human-atlas": {
    categories: ["co-the-nguoi", "sinh-ly-va-trao-doi-chat"],
    tags: [],
  },
  "/micro-world": { categories: ["te-bao-va-phan-tu", "mien-dich"], tags: [] },
  "/periodic-table": { categories: ["hoa-hoc", "vat-ly-hien-dai"], tags: [] },
  "/reaction-lab": { categories: ["hoa-hoc"], tags: [] },
  "/electron-configuration": {
    categories: ["hoa-hoc", "vat-ly-hien-dai"],
    tags: [],
  },
};

type Candidate = RelatedToolPick & {
  spec: ArticleMatchSpec;
  /** Thứ tự trong registry gốc — chỉ dùng để hoà điểm cho ổn định. */
  order: number;
};

/**
 * Mọi đích có thể hiện ở cuối bài: công cụ có khai điều kiện khớp (theo
 * thứ tự `SITE_TOOLS`) rồi tới mô hình đang sống có khai `articleMatch`
 * (theo thứ tự `MICRO_MODELS`).
 */
export const RELATED_TOOL_CANDIDATES: Candidate[] = [
  ...SITE_TOOLS.flatMap((tool, index) => {
    const spec = TOOL_ARTICLE_MATCH[tool.href];
    return spec
      ? [
          {
            kind: "tool" as const,
            href: tool.href,
            tool,
            spec,
            order: index,
          },
        ]
      : [];
  }),
  ...MICRO_MODELS.flatMap((model, index) => {
    return model.articleMatch && model.href && model.status === "live"
      ? [
          {
            kind: "model" as const,
            href: model.href,
            model,
            spec: model.articleMatch,
            order: index,
          },
        ]
      : [];
  }),
];

/**
 * Điểm khớp của một đích với chủ đề bài — cùng thang với `scoreRelated`
 * ở chiều xuôi: trúng danh mục = 2, mỗi thẻ trúng = 1. Khác ở chỗ danh
 * mục CHA chỉ tính 1: bài "quan sát bầu trời" thuộc lĩnh vực vũ trụ thật,
 * nhưng công cụ khớp đúng danh mục con (bản đồ bầu trời, bầu trời đêm)
 * phải thắng công cụ chỉ khớp lĩnh vực gốc (hệ Mặt Trời, dải Ngân Hà) —
 * tính cha bằng con thì mọi bài vũ trụ đều ra cùng hai công cụ đầu danh
 * sách. Điểm 1 của cha vẫn có giá trị khi cộng thêm một thẻ trúng (= 2).
 */
export function scoreToolMatch(
  topics: ArticleTopics,
  spec: ArticleMatchSpec,
): number {
  let score = 0;
  if (spec.categories.includes(topics.categorySlug)) {
    score += 2;
  } else if (
    topics.parentCategorySlug &&
    spec.categories.includes(topics.parentCategorySlug)
  ) {
    score += 1;
  }
  for (const tag of topics.tagSlugs) {
    if (spec.tags.includes(tag)) score += 1;
  }
  return score;
}

/**
 * Chọn tối đa `limit` đích cho cuối bài. Ngưỡng nhận y hệt chiều xuôi:
 * điểm ≥ 2 (trúng danh mục con, hoặc cha + một thẻ, hoặc trúng từ hai
 * thẻ), riêng đích chỉ khai thẻ thì một thẻ cũng tính — khi đó thẻ chính
 * là chủ đề (vd mô hình DNA với thẻ "dna").
 *
 * Thứ tự: điểm giảm dần; hoà điểm thì công cụ đứng trước mô hình (đích
 * tổng quát mở đường trước; mô hình cụ thể chỉ vượt lên khi điểm cao
 * hơn — vd bài miễn dịch gắn thẻ "vi-sinh-vat": mô hình bạch cầu 3 điểm
 * thắng hub Thế giới vi mô 2 điểm); hoà nữa thì theo thứ tự registry.
 */
export function pickRelatedTools(
  topics: ArticleTopics,
  limit = 2,
): RelatedToolPick[] {
  return RELATED_TOOL_CANDIDATES.map((candidate) => ({
    candidate,
    score: scoreToolMatch(topics, candidate.spec),
  }))
    .filter(
      ({ candidate, score }) =>
        score >= 2 || (candidate.spec.categories.length === 0 && score >= 1),
    )
    .sort(
      (a, b) =>
        b.score - a.score ||
        (a.candidate.kind === b.candidate.kind
          ? a.candidate.order - b.candidate.order
          : a.candidate.kind === "tool"
            ? -1
            : 1),
    )
    .slice(0, limit)
    .map(({ candidate }) =>
      candidate.kind === "tool"
        ? { kind: "tool" as const, href: candidate.href, tool: candidate.tool }
        : {
            kind: "model" as const,
            href: candidate.href,
            model: candidate.model,
          },
    );
}
