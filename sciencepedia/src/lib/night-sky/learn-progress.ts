import { LEARN_LESSONS, NUMBERED_LESSONS } from "./learn-content";

/**
 * Tiến độ "Học chòm sao" (PR-G): máy trạng thái thuần + đọc/ghi
 * localStorage, theo đúng tiền lệ của chuỗi gợi ý (`hints.ts`) và thẻ
 * "Tối nay sẽ thấy" (`night-sky-tonight-open`): chỉ ghi trên máy người
 * học, không tài khoản, không đồng bộ — panel nói rõ điều này.
 *
 * Tiến độ chỉ là danh sách "đã học n/12 bài" + một bài đang học dở để
 * học tiếp đúng nhịp đã dừng. Không điểm, không huy hiệu, không chuỗi
 * ngày — chủ sở hữu đã hai lần gỡ các khối kiểu đó khỏi sản phẩm.
 */

export const LEARN_STORAGE_KEY = "night-sky-learn-v1";

export type LearnProgressState = {
  /** Id các bài đã hoàn thành (gồm cả bài mở đầu "orientation"). */
  completed: readonly string[];
  /** Bài đang học dở và nhịp đã dừng — để "học tiếp" đúng chỗ. */
  current: { lessonId: string; beat: number } | null;
};

export function initialLearnProgress(): LearnProgressState {
  return { completed: [], current: null };
}

/** Bắt đầu (hoặc bắt đầu lại) một bài: ghi bài đang dở ở nhịp 0. Bài
    đã hoàn thành rồi thì học lại không làm mất dấu đã học. */
export function startLearnLesson(
  state: LearnProgressState,
  lessonId: string,
): LearnProgressState {
  return { ...state, current: { lessonId, beat: 0 } };
}

/** Ghi nhịp đang dừng của bài đang học (để thoát ra rồi quay lại). */
export function setLearnBeat(
  state: LearnProgressState,
  beat: number,
): LearnProgressState {
  if (!state.current) return state;
  return { ...state, current: { ...state.current, beat } };
}

/** Đánh dấu một bài đã học xong; nếu nó là bài đang dở thì dọn dở. */
export function completeLearnLesson(
  state: LearnProgressState,
  lessonId: string,
): LearnProgressState {
  return {
    completed: state.completed.includes(lessonId)
      ? state.completed
      : [...state.completed, lessonId],
    current: state.current?.lessonId === lessonId ? null : state.current,
  };
}

/** Số bài chòm sao đã học trên tổng 12 bài (bài mở đầu không tính). */
export function numberedProgress(state: LearnProgressState): {
  done: number;
  total: number;
} {
  const done = NUMBERED_LESSONS.filter((lesson) =>
    state.completed.includes(lesson.id),
  ).length;
  return { done, total: NUMBERED_LESSONS.length };
}

/**
 * Bài gợi ý học tiếp: bài đang dở trước (học nốt), rồi tới bài chưa
 * học đầu tiên mà bài neo của nó đã học (thứ tự gợi ý của lộ trình —
 * không khoá cứng: người học vẫn mở bài khác được, đây chỉ là gợi ý
 * mặc định). Mọi bài đều xong thì trả null.
 */
export function suggestedNextLesson(
  state: LearnProgressState,
): string | null {
  if (state.current) return state.current.lessonId;
  const done = new Set(state.completed);
  for (const lesson of LEARN_LESSONS) {
    if (done.has(lesson.id)) continue;
    if (lesson.requires && !done.has(lesson.requires)) continue;
    return lesson.id;
  }
  // Vòng hai: bài neo chưa học không được chặn mãi — lấy bài chưa
  // học đầu tiên còn lại theo thứ tự lộ trình.
  for (const lesson of LEARN_LESSONS) {
    if (!done.has(lesson.id)) return lesson.id;
  }
  return null;
}

/** Một chòm đã "vào sổ tay" chưa: có khi bài chứa nó đã học xong. */
export function constellationLearned(
  state: LearnProgressState,
  constellationId: string,
): boolean {
  return LEARN_LESSONS.some(
    (lesson) =>
      state.completed.includes(lesson.id) &&
      lesson.constellationIds.includes(constellationId),
  );
}

/** Kho tối thiểu mà hai hàm dưới cần — đúng hình của localStorage. */
export type LearnStorage = {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
};

function isValidProgress(value: unknown): value is LearnProgressState {
  if (typeof value !== "object" || value === null) return false;
  const state = value as LearnProgressState;
  if (!Array.isArray(state.completed)) return false;
  if (!state.completed.every((id) => typeof id === "string")) return false;
  if (state.current !== null) {
    if (typeof state.current !== "object") return false;
    if (typeof state.current.lessonId !== "string") return false;
    if (typeof state.current.beat !== "number") return false;
  }
  return true;
}

/** Đọc tiến độ: kho lỗi hoặc dữ liệu hỏng thì coi như chưa học gì —
    mất tiến độ còn hơn sập trang vì một chuỗi JSON lạ. Id bài không
    còn trong lộ trình (lộ trình đổi theo thời gian) bị lọc bỏ. */
export function loadLearnProgress(storage: LearnStorage): LearnProgressState {
  try {
    const raw = storage.getItem(LEARN_STORAGE_KEY);
    if (!raw) return initialLearnProgress();
    const parsed: unknown = JSON.parse(raw);
    if (!isValidProgress(parsed)) return initialLearnProgress();
    const known = new Set(LEARN_LESSONS.map((lesson) => lesson.id));
    return {
      completed: parsed.completed.filter((id) => known.has(id)),
      current:
        parsed.current && known.has(parsed.current.lessonId)
          ? parsed.current
          : null,
    };
  } catch {
    return initialLearnProgress();
  }
}

/** Ghi tiến độ. Lỗi kho (chế độ riêng tư…) thì bỏ qua lặng lẽ. */
export function persistLearnProgress(
  storage: LearnStorage,
  state: LearnProgressState,
): void {
  try {
    storage.setItem(LEARN_STORAGE_KEY, JSON.stringify(state));
  } catch {
    /* Bỏ qua — xem ghi chú trên. */
  }
}
