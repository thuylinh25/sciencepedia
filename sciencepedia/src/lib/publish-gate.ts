import { findDraftArtifacts } from "./draft-artifacts";

/**
 * Cổng xuất bản dùng chung cho mọi đường ghi vào `PUBLISHED` trong app
 * (form quản trị, nút bật/tắt nhanh) — kiểm toán kiến trúc 2026-12-14, P0-1.
 *
 * ## Vì sao file này tồn tại
 *
 * Trước P0-1 có hai làn publish, hai lớp chất lượng: pipeline bị
 * `scripts/check-publish.ts` CHẶN khi thiếu entity/nguồn/reviewer, còn form
 * admin và feed-sync ghi thẳng `PUBLISHED` không qua gate nào. File này đưa
 * các luật CHẶN của `check-publish.ts` vào app để server action cưỡng chế
 * ngay lúc ghi, thay vì hậu kiểm bằng script.
 *
 * ## Quan hệ với `scripts/check-publish.ts`
 *
 * Script vẫn là nơi rà toàn kho (kể cả bài cũ đã PUBLISHED trước P0-1) và
 * giữ các CẢNH không chặn. Các hằng số/ngưỡng ở đây PHẢI khớp script:
 * sửa ngưỡng thì sửa cả hai, và ghi lý do ở `docs/content-rules.md` trước.
 * Khác biệt có chủ ý duy nhất: `readingTime` không kiểm ở đây vì server
 * action tự tính lại từ nội dung lúc lưu — nó không thể lệch.
 *
 * Hàm thuần, không chạm CSDL: bên gọi nạp sẵn slug bài đã publish + số link
 * vào. Nhờ vậy form (client) và server action dùng chung một bộ luật, và
 * test không cần CSDL.
 */

/** Ngưỡng lấy từ docs/content-rules.md — khớp scripts/check-publish.ts. */
export const MIN_INTERNAL_LINKS = 3;
/** Bậc nguồn 1–2 (bình duyệt / cơ quan thẩm quyền) — xem chú thích Source.tier */
export const MIN_STRONG_SOURCES = 3;
export const STRONG_TIER = 2;

export type PublishGateSource = {
  title: string;
  tier: number;
  retractedAt?: Date | string | null;
};

export type PublishGateInput = {
  slug: string;
  content: string;
  contentEn?: string | null;
  coverImage?: string | null;
  entityId?: string | null;
  factCheck: string;
  reviewedById?: string | null;
  sources: PublishGateSource[];
  /**
   * Slug mọi bài ĐÃ PUBLISHED (không gồm chính bài này nếu nó chưa publish).
   * `null` = bên gọi không biết (form client): khi đó chỉ đếm số link nội bộ
   * viết trong bài, không kiểm chúng có resolve hay không — server kiểm nốt.
   */
  publishedSlugs: ReadonlySet<string> | null;
  /**
   * Số bài đã publish trỏ link vào bài này. `null` = không biết (client):
   * bỏ qua phép kiểm link vào, server kiểm nốt.
   */
  inboundCount: number | null;
};

/** Cùng biểu thức với check-publish.ts: chấp nhận cả tiền tố locale. */
const INTERNAL_LINK = /\]\(\/(?:[a-z]{2}\/)?articles\/([a-z0-9-]+)\)/gi;

/** Ghi công ảnh chép tay vào thân bài — CHẶN, xem check-publish.ts. */
const INLINE_CREDIT =
  /^\s*(?:\*\*|_)?\s*(?:Ảnh bìa|Ảnh|Nguồn ảnh|Image credit)\s*:/im;

const PROVENANCE = /\b(?:Nguồn|Source|Bản quyền|Trang chủ|viết lại từ)\b/i;

/**
 * Bỏ khối dẫn nguồn ở cuối bài — bản sao của `prose()` trong
 * check-publish.ts (script không import được vào app). Sửa một nơi thì
 * sửa cả nơi kia.
 */
function prose(markdown: string): string {
  const cut = markdown.lastIndexOf("\n---");
  if (cut === -1) return markdown;
  const tail = markdown.slice(cut);
  if (!/^\n-{3,}[ \t]*\n/.test(tail)) return markdown;
  if (tail.length > 1_000) return markdown;
  return PROVENANCE.test(tail) ? markdown.slice(0, cut).trimEnd() : markdown;
}

/** Slug các bài khác được link tới từ thân bài (không tính tự link). */
export function internalLinkSlugs(content: string, ownSlug: string): string[] {
  const linked = new Set<string>();
  for (const match of content.matchAll(INTERNAL_LINK)) {
    if (match[1] !== ownSlug) linked.add(match[1]);
  }
  return [...linked];
}

/**
 * Trả danh sách lý do CHẶN xuất bản; rỗng = qua gate.
 *
 * Thông điệp giữ nguyên văn phong của check-publish.ts để biên tập viên gặp
 * cùng một câu chữ ở form, ở server action và ở script rà kho.
 */
export function publishGateBlocks(input: PublishGateInput): string[] {
  const blocks: string[] = [];

  if (input.factCheck !== "PASSED") {
    blocks.push(`factCheck = ${input.factCheck}, cần PASSED`);
  }
  if (!input.reviewedById) {
    blocks.push("chưa có biên tập viên duyệt (reviewedById rỗng)");
  }

  const strong = input.sources.filter(
    (s) => s.tier <= STRONG_TIER && !s.retractedAt,
  );
  if (strong.length < MIN_STRONG_SOURCES) {
    blocks.push(
      `${strong.length}/${MIN_STRONG_SOURCES} nguồn bậc 1–2 còn hiệu lực ` +
        `(tổng ${input.sources.length} nguồn)`,
    );
  }
  for (const source of input.sources.filter((s) => s.retractedAt)) {
    blocks.push(`nguồn đã bị rút vẫn còn trong bài: ${source.title}`);
  }

  const linked = internalLinkSlugs(input.content, input.slug);
  if (input.publishedSlugs) {
    const resolved = linked.filter((slug) => input.publishedSlugs!.has(slug));
    if (resolved.length < MIN_INTERNAL_LINKS) {
      const dangling = linked.length - resolved.length;
      blocks.push(
        `${resolved.length}/${MIN_INTERNAL_LINKS} link nội bộ resolve được` +
          (dangling > 0 ? ` (${dangling} link chết)` : ""),
      );
    }
    // Miễn trừ duy nhất như check-publish: kho chưa có bài nào khác.
    if (input.publishedSlugs.size > 0 && input.inboundCount === 0) {
      blocks.push(
        "không bài nào trỏ vào (0 link vào) — thêm link từ một bài đã publish " +
          "trước khi xuất bản bài này",
      );
    }
  } else if (linked.length < MIN_INTERNAL_LINKS) {
    blocks.push(
      `${linked.length}/${MIN_INTERNAL_LINKS} link nội bộ trong bài — ` +
        "cần ít nhất 3 link tới bài đã xuất bản",
    );
  }

  if (!input.entityId) {
    blocks.push("chưa gắn entity (entityId rỗng) — bài nằm ngoài knowledge graph");
  }

  const artifacts = findDraftArtifacts(
    `${input.content}\n${input.contentEn ?? ""}`,
  );
  if (artifacts.length > 0) {
    blocks.push(
      `còn ${artifacts.length} dấu trích dẫn của công cụ soạn thảo trong bài: ` +
        artifacts.slice(0, 3).join(" "),
    );
  }

  if (INLINE_CREDIT.test(input.content)) {
    blocks.push("ghi công ảnh chép tay trong thân bài — phải nằm ở coverImageCredit");
  }

  const tail = input.content.slice(prose(input.content).length);
  const isLicence = /Bản quyền|viết lại từ/i.test(tail);
  if (tail.length > 0 && !isLicence && input.sources.length > 0) {
    blocks.push(
      "danh sách nguồn chép tay ở cuối bài trùng với mục Nguồn tham khảo " +
        "dựng từ CSDL — gỡ khỏi Markdown, giữ bản trong CSDL",
    );
  }

  if (!input.coverImage) {
    blocks.push("chưa có ảnh bìa");
  }

  return blocks;
}
