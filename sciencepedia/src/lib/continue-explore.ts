import { SYSTEM_IDS } from "./human-atlas/anatomy";
import type { ProgressSnapshot } from "./progress";

/**
 * Logic thuần của rail "Tiếp tục khám phá" trên trang chủ (kiểm toán UX
 * di động 2026-12-09, H-7 + §13.6 + §14E Medium #6): biến một
 * `ProgressSnapshot` (xem `lib/progress.ts`) thành tối đa BA thẻ tiếp
 * tục, theo thứ tự ưu tiên "đang dở trước, gần nhất sau":
 *
 *   1. Học chòm sao — bài đang học dở, hoặc bài gợi ý tiếp theo khi đã
 *      có bài học xong/mở đầu xong mà chưa dở bài nào;
 *   2. Atlas — hệ xem gần nhất + số hệ đã xem trên tổng số hệ thật;
 *   3. Thế giới vi mô — mô hình mở gần nhất + số đã khám phá trên tổng
 *      mô hình live thật;
 *   4. Bài viết — bài đọc gần nhất, chỉ khi còn chỗ trong ba thẻ.
 *
 * Không có tiến độ thật thì danh sách RỖNG và component không render
 * gì cả — trạng thái rỗng trung thực, không thẻ mẫu, không lời mời bịa.
 * Mọi tổng số đều tính từ dữ liệu thật (`SYSTEM_IDS`, snapshot do
 * `progress.ts` tự đếm từ `MICRO_MODELS` và lộ trình Học chòm sao),
 * không con số nào viết tay ở đây. Tên hiển thị (tên bài học, tên hệ,
 * tên mô hình) do component tra từ các lib nội dung tương ứng — module
 * này chỉ quyết ĐỊNH thẻ nào hiện, theo thứ tự nào, trỏ đi đâu.
 */

export const CONTINUE_MAX_CARDS = 3;

export type ContinueCard =
  | {
      kind: "lessons";
      href: "/night-sky";
      /** Bài cần mở tiếp: bài đang dở, không thì bài gợi ý kế tiếp;
          null khi đã học hết lộ trình. */
      lessonId: string | null;
      /** Đang học dở bài `lessonId` (học tiếp đúng chỗ đã dừng). */
      isCurrent: boolean;
      done: number;
      total: number;
      /** Tỉ lệ thanh tiến độ 0–1. */
      ratio: number;
    }
  | {
      kind: "atlas";
      href: "/human-atlas";
      /** Hệ xem gần nhất — component tra tên trong `humanAtlas.systemNames`. */
      systemId: string;
      count: number;
      total: number;
      ratio: number;
    }
  | {
      kind: "models";
      /** Đích là href thật của chính mô hình (tra ở component). */
      href: string;
      modelId: string;
      count: number;
      total: number;
      ratio: number;
    }
  | {
      kind: "articles";
      /** Đích là bài đọc gần nhất. */
      href: string;
      slug: string;
      count: number;
    };

function ratio(done: number, total: number): number {
  if (total <= 0) return 0;
  return Math.min(1, Math.max(0, done / total));
}

/**
 * Thuần: snapshot → danh sách thẻ tiếp tục (≤ `CONTINUE_MAX_CARDS`).
 * `modelHref` do caller truyền vào (tra `MICRO_MODELS` ở component/lib
 * nội dung): mô hình gần nhất không còn href thật thì thẻ mô hình bị
 * bỏ, không dựng liên kết chết.
 */
export function buildContinueCards(
  snapshot: ProgressSnapshot,
  modelHref: (modelId: string) => string | null,
): ContinueCard[] {
  const cards: ContinueCard[] = [];

  // 1 — Học chòm sao: có dấu vết khi đang dở một bài HOẶC đã hoàn
  // thành ít nhất một bài (kể cả bài mở đầu không đánh số — nó nằm
  // trong `completedIds` nhưng không tính vào `done`).
  const { lessons } = snapshot;
  if (lessons.current !== null || lessons.completedIds.length > 0) {
    cards.push({
      kind: "lessons",
      href: "/night-sky",
      lessonId: lessons.current?.lessonId ?? lessons.nextLessonId,
      isCurrent: lessons.current !== null,
      done: lessons.done,
      total: lessons.total,
      ratio: ratio(lessons.done, lessons.total),
    });
  }

  // 2 — Atlas: hệ gần nhất + số hệ đã xem trên tổng hệ của bộ dữ liệu.
  const { atlasSystems } = snapshot;
  if (atlasSystems.mostRecent !== null) {
    cards.push({
      kind: "atlas",
      href: "/human-atlas",
      systemId: atlasSystems.mostRecent.id,
      count: atlasSystems.count,
      total: SYSTEM_IDS.length,
      ratio: ratio(atlasSystems.count, SYSTEM_IDS.length),
    });
  }

  // 3 — Mô hình vi mô gần nhất.
  const { models } = snapshot;
  if (models.mostRecentId !== null) {
    const href = modelHref(models.mostRecentId);
    if (href !== null) {
      cards.push({
        kind: "models",
        href,
        modelId: models.mostRecentId,
        count: models.count,
        total: models.total,
        ratio: ratio(models.count, models.total),
      });
    }
  }

  // 4 — Bài viết gần nhất: chỉ vào khi còn chỗ.
  const { articles } = snapshot;
  if (articles.mostRecent !== null) {
    cards.push({
      kind: "articles",
      href: `/articles/${articles.mostRecent.id}`,
      slug: articles.mostRecent.id,
      count: articles.count,
    });
  }

  return cards.slice(0, CONTINUE_MAX_CARDS);
}
