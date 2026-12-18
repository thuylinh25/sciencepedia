"use client";

import { useCallback, useEffect, useState, useSyncExternalStore } from "react";

import { usePrefersReducedMotion } from "./use-prefers-reduced-motion";

/**
 * Trạng thái tự xoay dùng chung cho mọi bề mặt mô hình (DELTA-C1/C4/C6,
 * kiểm toán delta 2026-12-15).
 *
 * Trước đây mỗi bề mặt tự viết `effective = choice && !reducedMotion`:
 * người bật giảm chuyển động bấm nút không có tác dụng gì, `aria-pressed`
 * không bao giờ đổi — nút chết đúng với nhóm người dùng bị cổng ấy chặn,
 * trái với ghi chú "vẫn bật tay được" trong code. Ngữ nghĩa nay:
 *
 * - Chưa bấm lần nào (`choice === null`): mặc định BẬT, trừ khi giảm
 *   chuyển động hoặc Save-Data — hai tín hiệu "đừng tự chạy" rõ ràng
 *   nhất của người dùng (C4: render liên tục không còn là chi phí mặc
 *   định cho người đã nói muốn tiết kiệm).
 * - Bấm nút là ghi đè tay cho cảnh đó: bật được cả khi giảm chuyển
 *   động/Save-Data, tắt được khi đang quay. Nút luôn hiện đúng trạng
 *   thái thật (`spinning`), không có trạng thái chết.
 * - Quay liên tục quá `AUTO_ROTATE_STOP_MS` thì tự dừng và nút về
 *   trạng thái tắt thật (C4: một vòng ngắm là đủ; GPU điện thoại yếu
 *   không phải dựng hình vô hạn). Bấm lại là quay tiếp một lượt mới.
 *
 * `resolveAutoRotate` thuần tuý để test khoá ngữ nghĩa không cần DOM.
 */

/**
 * Tốc độ tự xoay mô hình Thế giới vi mô + DNA: 0,05 rad/s ≈ 2,9°/giây,
 * một vòng ~126 giây. Chủ trang yêu cầu giảm tốc 2026-12-18 (trước đây
 * 0,1 rad/s ≈ 5,7°/giây — mô hình dài như lông hút rễ quét đầu mút thành
 * cung lớn, nhìn nhanh và rối). Một hằng số chung để ba cảnh (chi tiết,
 * DNA, thẻ hub) không lệch tốc độ nhau nữa.
 */
export const AUTO_ROTATE_RAD_PER_SEC = 0.05;

/** Dừng tự xoay sau ~55 giây quay liên tục (DELTA-C4: 45–60s). */
export const AUTO_ROTATE_STOP_MS = 55_000;

/** Trễ rảnh trước khi quay lại sau khi thả tay kéo (DELTA-C2/C3). */
export const AUTO_ROTATE_RESUME_DELAY_MS = 4_000;

export function resolveAutoRotate(signals: {
  /** Lựa chọn tay; `null` = chưa bấm, theo mặc định. */
  choice: boolean | null;
  reducedMotion: boolean;
  saveData: boolean;
}): boolean {
  if (signals.choice !== null) return signals.choice;
  return !signals.reducedMotion && !signals.saveData;
}

type NetworkInformationLike = {
  saveData?: boolean;
  addEventListener?: (type: "change", listener: () => void) => void;
  removeEventListener?: (type: "change", listener: () => void) => void;
};

function connection(): NetworkInformationLike | undefined {
  return (navigator as Navigator & { connection?: NetworkInformationLike })
    .connection;
}

let cachedSaveData: boolean | null = null;

function subscribeSaveData(onChange: () => void) {
  const conn = connection();
  if (!conn?.addEventListener) return () => {};
  const handler = () => {
    cachedSaveData = null;
    onChange();
  };
  conn.addEventListener("change", handler);
  return () => conn.removeEventListener?.("change", handler);
}

function getSaveDataSnapshot(): boolean {
  if (cachedSaveData === null) {
    cachedSaveData = connection()?.saveData === true;
  }
  return cachedSaveData;
}

function getServerSnapshot(): boolean {
  return false;
}

/**
 * Chỉ Save-Data, không gộp mạng chậm như `useSlowConnection`: mạng 3G
 * là lý do hoãn TẢI dữ liệu nặng, không phải lý do cấm một chuyển động
 * đã tải xong. Safari/Firefox không có API → false.
 */
export function useSaveData(): boolean {
  return useSyncExternalStore(
    subscribeSaveData,
    getSaveDataSnapshot,
    getServerSnapshot,
  );
}

export function useAutoRotate(): {
  /** Trạng thái quay thật — nút bấm và cảnh cùng đọc một giá trị này. */
  spinning: boolean;
  /** Bấm nút: ghi đè tay, đảo trạng thái thật hiện tại. */
  toggle: () => void;
  /** Đặt thẳng trạng thái (Atlas: chọn mảnh dừng, bấm nút quay lại). */
  setSpinning: (next: boolean) => void;
} {
  const reducedMotion = usePrefersReducedMotion();
  const saveData = useSaveData();
  const [choice, setChoice] = useState<boolean | null>(null);
  const spinning = resolveAutoRotate({ choice, reducedMotion, saveData });

  const setSpinning = useCallback((next: boolean) => {
    setChoice(next);
  }, []);
  const toggle = useCallback(() => {
    setChoice((prev) =>
      prev === null
        ? !resolveAutoRotate({ choice: null, reducedMotion, saveData })
        : !prev,
    );
  }, [reducedMotion, saveData]);

  // C4: một lượt quay có hạn. Đồng hồ chạy theo trạng thái thật, nên
  // bấm tắt rồi bật lại là một lượt 55 giây mới; tự dừng thì ghi thành
  // lựa chọn tắt để nút hiện đúng và không tự bật lại khi tín hiệu
  // hệ thống đổi.
  useEffect(() => {
    if (!spinning) return;
    const timer = window.setTimeout(
      () => setChoice(false),
      AUTO_ROTATE_STOP_MS,
    );
    return () => window.clearTimeout(timer);
  }, [spinning]);

  return { spinning, toggle, setSpinning };
}
