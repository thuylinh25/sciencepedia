/**
 * Gợi ý khám phá cho người lần đầu mở "Mô phỏng bầu trời" (Top 10,
 * mục 9): một chuỗi ba gợi ý nhỏ dạy ba thao tác lõi của trang —
 * kéo để dạo trời, thu/phóng để nhìn gần, chạm một thiên thể để đọc
 * câu chuyện của nó. Gợi ý hiện tại chỉ hoàn thành khi người đọc
 * THẬT SỰ làm thao tác đó (trang theo dõi phương vị/góc nhìn/thiên
 * thể đang chọn rồi báo vào đây), hoặc khi họ bấm "gợi ý tiếp theo"
 * trên chính viên gợi ý; dấu ✕ tắt cả chuỗi. Chuỗi đã xong hoặc đã
 * tắt thì không bao giờ hiện lại — trang ghi cờ vào localStorage.
 *
 * Tệp này chỉ là máy trạng thái thuần + hai hàm đọc/ghi cờ qua một
 * interface kho tối thiểu (localStorage thoả mãn nó; kiểm thử dùng
 * kho giả trong bộ nhớ). Mọi quyết định "thao tác nào đã xảy ra"
 * nằm ở phía trang, không ở đây.
 */

export type SkyHintId = "pan" | "zoom" | "pick";

/** Thứ tự dạy: dạo trời trước (nền tảng), thu/phóng sau, chọn thiên
    thể cuối — đúng thứ tự một người mới chạm vào trang sẽ cần. */
export const SKY_HINT_ORDER: readonly SkyHintId[] = ["pan", "zoom", "pick"];

/** Khoá localStorage: giá trị "1" = chuỗi gợi ý đã kết thúc (xong
    hoặc bị tắt) ở các lần mở trước. Đặt tên theo cùng quy ước với
    `night-sky-tonight-open` của thẻ "Tối nay sẽ thấy". */
export const SKY_HINTS_STORAGE_KEY = "night-sky-hints-seen";

export type SkyHintsState = {
  /** Chỉ số của gợi ý đang hiện trong `SKY_HINT_ORDER`. */
  stepIndex: number;
  /** Chuỗi đã kết thúc: không hiện gì nữa, kể cả ở lần mở sau. */
  done: boolean;
};

export type SkyHintEvent = SkyHintId | "next" | "dismiss";

export function initialSkyHintsState(): SkyHintsState {
  return { stepIndex: 0, done: false };
}

/** Gợi ý đang chờ người đọc ở trạng thái này; null khi đã xong. */
export function currentSkyHint(state: SkyHintsState): SkyHintId | null {
  if (state.done) return null;
  return SKY_HINT_ORDER[state.stepIndex] ?? null;
}

/**
 * Bước chuyển trạng thái duy nhất của chuỗi gợi ý:
 * - Sự kiện thao tác chỉ tính khi khớp gợi ý ĐANG hiện (phóng to
 *   trong lúc đang dạy kéo trời không nhảy cóc qua bước kéo — thứ
 *   tự học giữ nguyên; thao tác đó vẫn được ghi nhận khi tới lượt
 *   của nó nếu người đọc làm lại).
 * - "next" (bấm thân viên gợi ý) qua bước bất kể gợi ý nào — lối
 *   thoát cho người không làm được thao tác (bàn phím, thiết bị lạ).
 * - "dismiss" kết thúc ngay.
 * - Qua gợi ý cuối là `done`.
 */
export function advanceSkyHints(
  state: SkyHintsState,
  event: SkyHintEvent,
): SkyHintsState {
  if (state.done) return state;
  if (event === "dismiss") return { stepIndex: state.stepIndex, done: true };
  const current = currentSkyHint(state);
  if (event !== "next" && event !== current) return state;
  const nextIndex = state.stepIndex + 1;
  return nextIndex >= SKY_HINT_ORDER.length
    ? { stepIndex: nextIndex, done: true }
    : { stepIndex: nextIndex, done: false };
}

/** Kho tối thiểu mà hai hàm dưới cần — đúng hình của localStorage. */
export type HintFlagStorage = {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
};

/** Đọc cờ đã-xem: storage lỗi (chế độ riêng tư, bị chặn) thì coi
    như CHƯA xem — gợi ý hiện lại còn hơn là mất hẳn vì một lỗi kho. */
export function loadSkyHintsState(storage: HintFlagStorage): SkyHintsState {
  try {
    return storage.getItem(SKY_HINTS_STORAGE_KEY) === "1"
      ? { stepIndex: SKY_HINT_ORDER.length, done: true }
      : initialSkyHintsState();
  } catch {
    return initialSkyHintsState();
  }
}

/** Ghi cờ khi chuỗi kết thúc. Lỗi kho thì bỏ qua lặng lẽ: lần mở
    sau gợi ý có thể hiện lại, nhưng trang không được sập vì nó. */
export function persistSkyHintsDone(storage: HintFlagStorage): void {
  try {
    storage.setItem(SKY_HINTS_STORAGE_KEY, "1");
  } catch {
    /* Bỏ qua — xem ghi chú trên. */
  }
}

/** Khoảng cách góc ngắn nhất giữa hai phương vị (độ, 0–180): trang
    dùng để nhận biết một cú kéo trời thật (đổi hướng đủ lớn) so với
    rung tay/nhiễu thăm dò của engine. */
export function angularDeltaDeg(a: number, b: number): number {
  const diff = Math.abs(((a - b) % 360 + 360) % 360);
  return diff > 180 ? 360 - diff : diff;
}
