import { useEffect, useState } from "react";

import { loadVisitedModels } from "./visited-models";
import { MICRO_MODELS } from "./micro-world";
import {
  initialLearnProgress,
  loadLearnProgress,
  numberedProgress,
  suggestedNextLesson,
  type LearnProgressState,
} from "./night-sky/learn-progress";

/**
 * Kho tiến độ khám phá TỔNG QUÁT (audit mobile UX 2026-12-09, H-7 +
 * §13.6 — Medium #6, phần nền): một chỗ đọc chung cho bốn loại dấu vết
 * người học để lại trên máy của chính họ:
 *
 * - mô hình vi mô đã mở — kho RIÊNG đã có từ trước (`visited-models.ts`,
 *   key `micro-world-visited`); kho này chỉ ĐỌC QUA nó, không di trú,
 *   không đổi key — dữ liệu thật của người dùng đang nằm ở đó.
 * - bài "Học chòm sao" — kho RIÊNG đã có (`night-sky/learn-progress.ts`,
 *   key `night-sky-learn-v1`); cũng chỉ đọc qua.
 * - hệ giải phẫu Atlas đã xem — key MỚI `atlas-systems-visited`.
 * - bài viết đã đọc — key MỚI `articles-read`.
 *
 * Hai loại mới lưu kèm thời gian xem (mới nhất trước) vì rail "Tiếp tục
 * khám phá" (PR sau) cần biết "gần nhất là gì", không chỉ "đã xem gì".
 * Bài viết có trần 50 mục: dấu vết dẫn đường không phải lịch sử duyệt
 * web, để phình vô hạn trong localStorage là sai mục đích.
 *
 * Tất cả vẫn là dữ liệu thụ động trên máy người học: không tài khoản,
 * không máy chủ, không điểm số, không huy hiệu — đúng ràng buộc chủ sở
 * hữu đã chốt (xem `visited-models.ts`).
 */

export const ATLAS_SYSTEMS_KEY = "atlas-systems-visited";
export const ARTICLES_READ_KEY = "articles-read";
export const ARTICLES_READ_LIMIT = 50;

/** Sự kiện cùng-tab báo "tiến độ vừa đổi" — `storage` event chỉ bắn ở
    TAB KHÁC, nên consumer cùng tab (rail trang chủ sau này) cần kênh
    này để cập nhật ngay sau một lần đánh dấu. */
export const PROGRESS_EVENT = "sciencepedia-progress";

/** Một dấu vết có thời gian: `id` là mã hệ Atlas hoặc slug bài viết. */
export type TimedVisit = {
  id: string;
  /** Mốc thời gian xem gần nhất (ms epoch). */
  at: number;
};

/** Kho tối thiểu mà các hàm đọc/ghi thuần cần — đúng hình localStorage. */
export type ProgressStorage = {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
};

// ------------------------------------------------------------ thuần: parse

/**
 * Đọc một danh sách dấu vết từ chuỗi JSON thô: dữ liệu hỏng, sai hình
 * hay trùng id đều được dọn về một danh sách sạch, mới nhất trước —
 * mất dấu còn hơn sập trang vì một chuỗi lạ trong localStorage (cùng
 * triết lý với `loadLearnProgress`).
 */
export function parseTimedVisits(raw: string | null): TimedVisit[] {
  if (!raw) return [];
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return [];
  }
  if (!Array.isArray(parsed)) return [];
  const byId = new Map<string, number>();
  for (const item of parsed) {
    if (typeof item !== "object" || item === null) continue;
    const { id, at } = item as { id?: unknown; at?: unknown };
    if (typeof id !== "string" || id.length === 0) continue;
    if (typeof at !== "number" || !Number.isFinite(at)) continue;
    // Trùng id: giữ mốc MỚI NHẤT, không phải bản ghi gặp đầu tiên.
    if (at > (byId.get(id) ?? -Infinity)) byId.set(id, at);
  }
  return [...byId.entries()]
    .map(([id, at]) => ({ id, at }))
    .sort((a, b) => b.at - a.at);
}

/**
 * Ghi một lần xem vào danh sách: id đã có thì chỉ cập nhật mốc thời
 * gian (không trùng, không đổi số lượng), rồi sắp mới nhất trước và
 * cắt ở `limit` (mục cũ nhất rơi ra trước).
 */
export function recordTimedVisit(
  visits: readonly TimedVisit[],
  id: string,
  at: number,
  limit: number = Number.POSITIVE_INFINITY,
): TimedVisit[] {
  const rest = visits.filter((visit) => visit.id !== id);
  // Chèn ở đầu rồi sort ỔN ĐỊNH theo thời gian: hai lần xem cùng một
  // mốc thì lần ghi sau (vừa xảy ra) vẫn đứng trước.
  return [{ id, at }, ...rest]
    .sort((a, b) => b.at - a.at)
    .slice(0, Math.max(0, limit));
}

function loadTimedVisits(storage: ProgressStorage, key: string): TimedVisit[] {
  try {
    return parseTimedVisits(storage.getItem(key));
  } catch {
    return [];
  }
}

function persistTimedVisits(
  storage: ProgressStorage,
  key: string,
  visits: readonly TimedVisit[],
): void {
  try {
    storage.setItem(key, JSON.stringify(visits));
  } catch {
    // localStorage bị chặn thì dấu chỉ mất — chấp nhận được.
  }
}

// ------------------------------------------------- Atlas: hệ đã xem

export function loadAtlasSystemsVisited(
  storage: ProgressStorage,
): TimedVisit[] {
  return loadTimedVisits(storage, ATLAS_SYSTEMS_KEY);
}

/** Thuần: danh sách hệ sau khi xem thêm một hệ ở mốc `at`. */
export function recordAtlasSystemVisit(
  visits: readonly TimedVisit[],
  systemId: string,
  at: number,
): TimedVisit[] {
  return recordTimedVisit(visits, systemId, at);
}

// ------------------------------------------------- Bài viết đã đọc

export function loadArticlesRead(storage: ProgressStorage): TimedVisit[] {
  return loadTimedVisits(storage, ARTICLES_READ_KEY);
}

/** Thuần: danh sách bài sau khi đọc thêm một bài (trần ARTICLES_READ_LIMIT). */
export function recordArticleRead(
  visits: readonly TimedVisit[],
  slug: string,
  at: number,
): TimedVisit[] {
  return recordTimedVisit(visits, slug, at, ARTICLES_READ_LIMIT);
}

// ------------------------------------------------------------ snapshot

export type ProgressSnapshot = {
  models: {
    /** Id các mô hình đã mở, theo thứ tự mở lần đầu (kho cũ giữ vậy). */
    visitedIds: string[];
    count: number;
    /** Tổng mô hình đang live trên hub — cùng cách hub tự đếm. */
    total: number;
    /** Mô hình mở gần nhất (phần tử cuối của kho cũ). */
    mostRecentId: string | null;
  };
  lessons: {
    completedIds: string[];
    /** Số bài chòm sao đã học / tổng 12 — từ chính kho Học chòm sao. */
    done: number;
    total: number;
    /** Bài đang học dở (học tiếp đúng chỗ), null nếu không có. */
    current: LearnProgressState["current"];
    /** Bài gợi ý học tiếp; null khi đã học hết. */
    nextLessonId: string | null;
  };
  atlasSystems: {
    /** Mới nhất trước. */
    visits: TimedVisit[];
    count: number;
    mostRecent: TimedVisit | null;
  };
  articles: {
    /** Mới nhất trước, tối đa ARTICLES_READ_LIMIT mục. */
    visits: TimedVisit[];
    count: number;
    mostRecent: TimedVisit | null;
  };
};

/** Tổng mô hình live — khớp `liveCount` của trang hub vi mô. */
export function liveModelTotal(): number {
  return MICRO_MODELS.filter((m) => m.status === "live" && m.href).length;
}

/**
 * Thuần: gộp bốn nguồn dấu vết thành một snapshot cho rail "Tiếp tục
 * khám phá". Nguồn vào là dữ liệu ĐÃ đọc từ các kho; hàm này không
 * chạm localStorage nên test được trọn vẹn.
 */
export function buildProgressSnapshot(input: {
  modelIds: readonly string[];
  learn: LearnProgressState;
  atlasSystems: readonly TimedVisit[];
  articles: readonly TimedVisit[];
}): ProgressSnapshot {
  const atlasSystems = [...input.atlasSystems].sort((a, b) => b.at - a.at);
  const articles = [...input.articles].sort((a, b) => b.at - a.at);
  const numbered = numberedProgress(input.learn);
  return {
    models: {
      visitedIds: [...input.modelIds],
      count: input.modelIds.length,
      total: liveModelTotal(),
      mostRecentId: input.modelIds[input.modelIds.length - 1] ?? null,
    },
    lessons: {
      completedIds: [...input.learn.completed],
      done: numbered.done,
      total: numbered.total,
      current: input.learn.current,
      nextLessonId: suggestedNextLesson(input.learn),
    },
    atlasSystems: {
      visits: atlasSystems,
      count: atlasSystems.length,
      mostRecent: atlasSystems[0] ?? null,
    },
    articles: {
      visits: articles,
      count: articles.length,
      mostRecent: articles[0] ?? null,
    },
  };
}

/** Snapshot rỗng — dùng khi chưa có localStorage (SSR, lần đọc đầu). */
export function emptyProgressSnapshot(): ProgressSnapshot {
  return buildProgressSnapshot({
    modelIds: [],
    learn: initialLearnProgress(),
    atlasSystems: [],
    articles: [],
  });
}

/**
 * Đọc snapshot từ localStorage của trình duyệt hiện tại. Mô hình đọc
 * QUA `visited-models`, bài học đọc QUA `learn-progress` — hai kho cũ
 * giữ nguyên key và API của chúng.
 */
export function loadProgressSnapshot(): ProgressSnapshot {
  if (typeof window === "undefined") return emptyProgressSnapshot();
  try {
    const storage = window.localStorage;
    return buildProgressSnapshot({
      modelIds: loadVisitedModels(),
      learn: loadLearnProgress(storage),
      atlasSystems: loadAtlasSystemsVisited(storage),
      articles: loadArticlesRead(storage),
    });
  } catch {
    return emptyProgressSnapshot();
  }
}

// ------------------------------------------------- đánh dấu (trình duyệt)

function emitProgressChanged(): void {
  try {
    window.dispatchEvent(new CustomEvent(PROGRESS_EVENT));
  } catch {
    // Không có window (SSR) thì không có ai để báo — bỏ qua.
  }
}

/** Đánh dấu một hệ Atlas vừa được mở/chọn. Gọi xong bắn PROGRESS_EVENT. */
export function markAtlasSystemVisited(systemId: string): void {
  try {
    const storage = window.localStorage;
    persistTimedVisits(
      storage,
      ATLAS_SYSTEMS_KEY,
      recordAtlasSystemVisit(
        loadAtlasSystemsVisited(storage),
        systemId,
        Date.now(),
      ),
    );
    emitProgressChanged();
  } catch {
    // Kho bị chặn: mất dấu lần này, không làm phiền người xem.
  }
}

/** Đánh dấu một bài viết vừa được mở. Gọi xong bắn PROGRESS_EVENT. */
export function markArticleRead(slug: string): void {
  try {
    const storage = window.localStorage;
    persistTimedVisits(
      storage,
      ARTICLES_READ_KEY,
      recordArticleRead(loadArticlesRead(storage), slug, Date.now()),
    );
    emitProgressChanged();
  } catch {
    // Như trên.
  }
}

// ------------------------------------------------------------ hook React

/**
 * Snapshot tiến độ cho component client: null cho tới sau mount (tiến
 * độ chỉ có trên máy người xem — render phía server không được bịa),
 * rồi tự cập nhật khi có đánh dấu mới cùng tab (PROGRESS_EVENT) hoặc
 * tab khác đổi kho (`storage` event).
 */
export function useProgressSnapshot(): ProgressSnapshot | null {
  const [snapshot, setSnapshot] = useState<ProgressSnapshot | null>(null);
  useEffect(() => {
    const refresh = () => setSnapshot(loadProgressSnapshot());
    refresh();
    window.addEventListener(PROGRESS_EVENT, refresh);
    window.addEventListener("storage", refresh);
    return () => {
      window.removeEventListener(PROGRESS_EVENT, refresh);
      window.removeEventListener("storage", refresh);
    };
  }, []);
  return snapshot;
}
