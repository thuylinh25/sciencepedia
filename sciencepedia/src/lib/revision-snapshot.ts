/**
 * Ảnh chụp phiên bản đầy đủ song ngữ + nguồn (kiểm toán kiến trúc
 * 2026-12-14, P3).
 *
 * Trước đây `Revision` chỉ chụp `title` + `content` (VI). Hệ quả thật
 * đã xảy ra: bản EN từng phải cứu bằng file salvage ngoài CSDL vì lịch
 * sử không giữ nó. Từ nay mọi lượt lưu qua admin chụp đủ
 * title/summary/content cả hai ngôn ngữ và nguyên trạng danh sách
 * nguồn tại thời điểm lưu.
 *
 * Logic thuần ở đây, I/O ở `src/server/actions/articles.ts` — cùng mẫu
 * với `publish-gate.ts`. Script biên tập một lần cũ vẫn ghi
 * title/content như trước; cột mới nullable nên chúng vẫn hợp lệ, và
 * NULL ở hàng cũ nghĩa là "lượt chụp đó không ghi", không phải trống.
 */

export type SnapshotArticleFields = {
  title: string;
  titleEn: string | null;
  summary: string;
  summaryEn: string | null;
  content: string;
  contentEn: string | null;
};

export type SnapshotSourceInput = {
  title: string;
  url: string | null;
  publisher: string | null;
  year: number | null;
  tier: number;
  doi: string | null;
  accessedAt: Date | string | null;
  retractedAt: Date | string | null;
};

export type SnapshotSource = {
  title: string;
  url: string | null;
  publisher: string | null;
  year: number | null;
  tier: number;
  doi: string | null;
  accessedAt: string | null;
  retractedAt: string | null;
};

export type RevisionSnapshot = SnapshotArticleFields & {
  sources: SnapshotSource[];
};

function isoOrNull(value: Date | string | null): string | null {
  if (!value) return null;
  return value instanceof Date ? value.toISOString() : value;
}

/**
 * Chuẩn hoá danh sách nguồn về dạng JSON ổn định: ngày thành chuỗi ISO,
 * sắp xếp theo (title, url, doi) để hai lượt chụp cùng một tập nguồn
 * cho ra cùng một mảng bất kể thứ tự hàng trong CSDL — điều kiện để
 * `snapshotChanged` so sánh được bằng JSON.
 */
export function snapshotSources(
  sources: readonly SnapshotSourceInput[],
): SnapshotSource[] {
  return sources
    .map((s) => ({
      title: s.title,
      url: s.url,
      publisher: s.publisher,
      year: s.year,
      tier: s.tier,
      doi: s.doi,
      accessedAt: isoOrNull(s.accessedAt),
      retractedAt: isoOrNull(s.retractedAt),
    }))
    .sort(
      (a, b) =>
        a.title.localeCompare(b.title) ||
        (a.url ?? "").localeCompare(b.url ?? "") ||
        (a.doi ?? "").localeCompare(b.doi ?? ""),
    );
}

export function buildRevisionSnapshot(
  fields: SnapshotArticleFields,
  sources: readonly SnapshotSourceInput[],
): RevisionSnapshot {
  // Nhặt tường minh từng trường: đầu vào ở nơi gọi là cả object form
  // (slug, coverImage…) — trải nguyên object sẽ đẩy trường lạ vào
  // lượt ghi Revision.
  return {
    title: fields.title,
    titleEn: fields.titleEn,
    summary: fields.summary,
    summaryEn: fields.summaryEn,
    content: fields.content,
    contentEn: fields.contentEn,
    sources: snapshotSources(sources),
  };
}

/**
 * Có cần ghi một hàng Revision mới không? Trước P3 chỉ nội dung VI đổi
 * mới chụp — sửa bản EN, tóm tắt hay nguồn thì lịch sử im lặng, đúng
 * lỗ hổng đợt này đóng. Nay bất kỳ trường song ngữ nào hoặc tập nguồn
 * đổi đều chụp.
 */
export function snapshotChanged(
  existing: RevisionSnapshot,
  next: RevisionSnapshot,
): boolean {
  return (
    existing.title !== next.title ||
    existing.titleEn !== next.titleEn ||
    existing.summary !== next.summary ||
    existing.summaryEn !== next.summaryEn ||
    existing.content !== next.content ||
    existing.contentEn !== next.contentEn ||
    JSON.stringify(existing.sources) !== JSON.stringify(next.sources)
  );
}
