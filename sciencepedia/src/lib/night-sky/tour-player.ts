import type { TourStop } from "@/lib/night-sky/tour";

/**
 * Máy trạng thái phát tour — phần THUẦN của tour điện ảnh (PR-D).
 *
 * `tour.ts` lo việc CHỌN điểm dừng từ báo cáo bầu trời; module này lo
 * việc PHÁT: đang ở điểm nào, đã ngắm bao lâu, tự lướt hay đang dừng.
 * Tách thành hàm thuần trên (trạng thái, sự kiện, bảng thời lượng) để
 * kiểm thử được từng chuyển đổi mà không cần đồng hồ thật hay DOM —
 * component chỉ việc bơm sự kiện `tick` theo nhịp interval và vẽ lại.
 *
 * ## Thời lượng mỗi điểm dừng (dwell)
 *
 * Một điểm dừng phải đủ lâu để (1) camera bay tới nơi, (2) người đọc
 * đọc hết câu fact, (3) còn dư vài giây chỉ để ngắm. Fact dài thì ở
 * lâu hơn: 9 giây nền + 45 ms mỗi ký tự fact, kẹp trong [10 s, 16 s]
 * — fact điển hình (~70 ký tự) cho ≈ 12 giây. Điểm mở đầu không có
 * fact: cố định 9 giây. Toàn tour (mở đầu + tối đa 4 thiên thể) vì
 * thế dài khoảng 1 phút — con số panel "Tối nay" hứa (`tourApproxMinutes`)
 * tính từ chính bảng thời lượng này nên hai nơi không bao giờ lệch nhau.
 *
 * ## Đếm điểm dừng
 *
 * Panel đếm theo THIÊN THỂ ("3 thiên thể"); thẻ tour cũng vậy: điểm
 * mở đầu được ghi nhãn riêng là phần mở đầu, các điểm thiên thể đánh
 * số 1..N trên tổng số thiên thể — không còn cảnh thẻ ghi "1/4" trong
 * khi panel ghi "3 thiên thể" như bản trước PR-D.
 *
 * ## Ai được quyền dừng tour
 *
 * - Người đọc bấm Tạm dừng, hoặc CHẠM VÀO KHUNG TRỜI (kéo/zoom/chọn
 *   thiên thể — sự kiện `grab`): tour nhường quyền điều khiển ngay,
 *   không giành lại. Chỉ bấm Chạy tiếp mới phát tiếp.
 * - Bấm Trước/Tiếp: nhảy điểm và ĐẶT LẠI đồng hồ của điểm mới, giữ
 *   nguyên trạng thái phát/dừng — người đang ngắm thủ công không bị
 *   ép tự chạy lại.
 * - `prefers-reduced-motion`: component không bật tự phát ngay từ
 *   đầu (`startPlayback(false)` → trạng thái dừng), tôn trọng lựa
 *   chọn giảm chuyển động của hệ điều hành; người đọc vẫn bấm Tiếp
 *   thủ công hoặc chủ động bấm Chạy tiếp.
 */

export type TourPlaybackPhase = "playing" | "paused" | "done";

export type TourPlayback = {
  /** Vị trí trong `stops` (gồm cả điểm mở đầu ở 0). */
  index: number;
  phase: TourPlaybackPhase;
  /** Đã ngắm bao lâu ở điểm hiện tại (ms). */
  elapsedMs: number;
};

export type TourPlaybackEvent =
  | { type: "tick"; dtMs: number }
  | { type: "next" }
  | { type: "prev" }
  | { type: "pause" }
  | { type: "resume" }
  | { type: "grab" }
  | { type: "restart"; auto: boolean };

/** Điểm mở đầu: 9 giây — đủ đọc hai câu dẫn mà không sốt ruột. */
export const INTRO_DWELL_MS = 9_000;
const OBJECT_BASE_MS = 9_000;
const OBJECT_PER_CHAR_MS = 45;
const OBJECT_MIN_MS = 10_000;
const OBJECT_MAX_MS = 16_000;

/** Thời lượng ngắm của một điểm dừng; `factLength` là độ dài câu fact
 *  theo ngôn ngữ đang hiển thị (chỉ dùng cho điểm thiên thể). */
export function dwellMsForStop(stop: TourStop, factLength: number): number {
  if (stop.kind === "intro") return INTRO_DWELL_MS;
  const scaled = OBJECT_BASE_MS + Math.max(0, factLength) * OBJECT_PER_CHAR_MS;
  return Math.min(OBJECT_MAX_MS, Math.max(OBJECT_MIN_MS, scaled));
}

/** Bảng thời lượng cho cả tour, theo thứ tự `stops`. */
export function tourDwells(
  stops: TourStop[],
  factLengthOf: (stop: TourStop) => number,
): number[] {
  return stops.map((stop) => dwellMsForStop(stop, factLengthOf(stop)));
}

/** Tổng thời lượng tour nếu phát liền một mạch (ms). */
export function tourTotalMs(
  stops: TourStop[],
  factLengthOf: (stop: TourStop) => number,
): number {
  return tourDwells(stops, factLengthOf).reduce((sum, ms) => sum + ms, 0);
}

/** Số phút làm tròn mà panel "Tối nay" hứa — tính từ cùng bảng thời
 *  lượng với máy phát, tối thiểu 1 phút. */
export function tourApproxMinutes(
  stops: TourStop[],
  factLengthOf: (stop: TourStop) => number,
): number {
  return Math.max(1, Math.round(tourTotalMs(stops, factLengthOf) / 60_000));
}

/** Trạng thái mở màn: tự phát nếu `auto`, dừng sẵn nếu người đọc
 *  chọn giảm chuyển động. */
export function startPlayback(auto: boolean): TourPlayback {
  return { index: 0, phase: auto ? "playing" : "paused", elapsedMs: 0 };
}

export function stepPlayback(
  state: TourPlayback,
  event: TourPlaybackEvent,
  dwells: number[],
): TourPlayback {
  if (dwells.length === 0) return state;
  const last = dwells.length - 1;
  const clampIndex = Math.min(Math.max(state.index, 0), last);

  switch (event.type) {
    case "tick": {
      if (state.phase !== "playing") return state;
      let index = clampIndex;
      let elapsed = state.elapsedMs + Math.max(0, event.dtMs);
      while (elapsed >= dwells[index]) {
        if (index >= last) {
          return { index: last, phase: "done", elapsedMs: dwells[last] };
        }
        elapsed -= dwells[index];
        index += 1;
      }
      return { index, phase: "playing", elapsedMs: elapsed };
    }
    case "next": {
      if (state.phase === "done") return state;
      if (clampIndex >= last) {
        return { index: last, phase: "done", elapsedMs: dwells[last] };
      }
      return { ...state, index: clampIndex + 1, elapsedMs: 0 };
    }
    case "prev": {
      if (clampIndex <= 0 && state.phase !== "done") {
        return state.phase === "paused" || state.phase === "playing"
          ? { ...state, index: 0, elapsedMs: 0 }
          : state;
      }
      return {
        index: Math.max(0, clampIndex - 1),
        phase: state.phase === "done" ? "paused" : state.phase,
        elapsedMs: 0,
      };
    }
    case "pause":
    case "grab": {
      if (state.phase !== "playing") return state;
      return { ...state, phase: "paused" };
    }
    case "resume": {
      if (state.phase !== "paused") return state;
      return { ...state, phase: "playing" };
    }
    case "restart": {
      return startPlayback(event.auto);
    }
  }
}

/** Tiến độ của điểm dừng hiện tại, 0..1 — thanh tiến độ mảnh trên thẻ. */
export function stopFraction(state: TourPlayback, dwells: number[]): number {
  const dwell = dwells[state.index];
  if (!dwell) return 0;
  if (state.phase === "done") return 1;
  return Math.min(1, Math.max(0, state.elapsedMs / dwell));
}

/** Thời gian còn lại của tour (ms) nếu cứ phát tiếp từ đây. */
export function remainingMs(state: TourPlayback, dwells: number[]): number {
  if (state.phase === "done") return 0;
  let total = 0;
  for (let i = state.index; i < dwells.length; i += 1) {
    total += dwells[i];
  }
  return Math.max(0, total - state.elapsedMs);
}
