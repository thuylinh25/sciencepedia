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

function persist(storage: SeriesStorage, next: ReadonlySet<string>): void {
  try {
    storage.setItem(SERIES_READ_KEY, JSON.stringify([...next]));
  } catch {
    // Không lưu được thì giữ trong bộ nhớ của phiên này.
  }
}

/**
 * Bỏ đánh dấu một bài (DELTA-B1): mở nhầm bài không còn là "đã đọc"
 * vĩnh viễn. Trả về tập mới, không sửa tập cũ.
 */
export function unmarkRead(
  storage: SeriesStorage,
  current: ReadonlySet<string>,
  slug: string,
): Set<string> {
  const next = new Set(current);
  next.delete(slug);
  persist(storage, next);
  return next;
}

/**
 * Đặt lại tiến độ một series (DELTA-B1): gỡ dấu mọi bài của series này,
 * giữ nguyên dấu của các series khác. Lưu ý trung thực: kho chỉ là tập
 * slug, nên một bài thuộc nhiều series sẽ mất dấu ở các series kia nữa —
 * giao diện phải nói rõ điều đó trước khi đặt lại.
 */
export function resetSeriesProgress(
  storage: SeriesStorage,
  current: ReadonlySet<string>,
  articleSlugs: readonly string[],
): Set<string> {
  const next = new Set(current);
  for (const slug of articleSlugs) next.delete(slug);
  persist(storage, next);
  return next;
}

export type SeriesProgressState = {
  total: number;
  readCount: number;
  /** Bài chưa đọc đầu tiên; null khi đã đọc hết (hoặc series rỗng). */
  next: { slug: string; position: number } | null;
  status: "not-started" | "in-progress" | "complete";
  /**
   * Vị trí hiển thị ở đầu khối tiến độ: vị trí của bài đọc tiếp
   * (firstUnread), KHÔNG phải readCount + 1 — đọc không theo thứ tự thì
   * hai số này lệch nhau và mọi bề mặt phải nói cùng một số (DELTA-B3).
   * Đã đọc hết thì là bài cuối.
   */
  displayPosition: number;
};

/** Một nguồn sự thật cho trạng thái tiến độ ở thẻ/dải/chi tiết (B3). */
export function seriesProgressState(
  read: ReadonlySet<string>,
  articleSlugs: readonly string[],
): SeriesProgressState {
  const total = articleSlugs.length;
  const readCount = readCountIn(read, articleSlugs);
  const next = firstUnread(read, articleSlugs);
  return {
    total,
    readCount,
    next,
    status:
      readCount === 0
        ? "not-started"
        : next === null
          ? "complete"
          : "in-progress",
    displayPosition: next ? next.position : total,
  };
}
