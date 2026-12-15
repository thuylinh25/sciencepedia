/**
 * Tiến độ đọc series — chỉ lưu trên máy người đọc (localStorage), không
 * tài khoản, không máy chủ (Linh chốt 2026-12-15). Mở một bài thuộc
 * series là bài đó được đánh dấu đã đọc; "Đọc tiếp" trỏ tới bài chưa đọc
 * đầu tiên trong lộ trình. Không điểm, không chuỗi ngày, không quiz.
 *
 * Logic thuần tách khỏi component để test được: parse dữ liệu lưu (có thể
 * hỏng/cũ), thêm bài đã đọc, đếm tiến độ, tìm bài tiếp theo.
 */

export const SERIES_READ_KEY = "sciencepedia:series-read:v1";

/** Kho tối thiểu mà các hàm dưới cần — đúng hình của localStorage. */
export type SeriesStorage = {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
};

export function parseReadSlugs(raw: string | null): Set<string> {
  if (!raw) return new Set();
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return new Set();
    return new Set(
      parsed.filter(
        (item): item is string =>
          typeof item === "string" && item.length > 0,
      ),
    );
  } catch {
    return new Set();
  }
}

export function loadReadSlugs(storage: SeriesStorage): Set<string> {
  try {
    return parseReadSlugs(storage.getItem(SERIES_READ_KEY));
  } catch {
    // localStorage bị chặn (chế độ riêng tư nghiêm ngặt) — tiến độ chỉ
    // sống trong phiên, trang vẫn đọc bình thường.
    return new Set();
  }
}

/** Đánh dấu một bài đã đọc; trả về tập mới (không sửa tập cũ). */
export function markRead(
  storage: SeriesStorage,
  current: ReadonlySet<string>,
  slug: string,
): Set<string> {
  const next = new Set(current);
  next.add(slug);
  try {
    storage.setItem(SERIES_READ_KEY, JSON.stringify([...next]));
  } catch {
    // Không lưu được thì giữ trong bộ nhớ của phiên này.
  }
  return next;
}

export function readCountIn(
  read: ReadonlySet<string>,
  articleSlugs: readonly string[],
): number {
  return articleSlugs.filter((slug) => read.has(slug)).length;
}

/** Bài chưa đọc đầu tiên theo thứ tự lộ trình; null khi đã đọc hết. */
export function firstUnread(
  read: ReadonlySet<string>,
  articleSlugs: readonly string[],
): { slug: string; position: number } | null {
  const index = articleSlugs.findIndex((slug) => !read.has(slug));
  if (index === -1) return null;
  return { slug: articleSlugs[index], position: index + 1 };
}
