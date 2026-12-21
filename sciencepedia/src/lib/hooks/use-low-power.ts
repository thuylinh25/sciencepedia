"use client";

import { useSyncExternalStore } from "react";

/**
 * Nhận diện máy yếu cho các sân khấu 3D (TOOL-05, kiểm toán UX
 * 2026-12-15): cơ chế `lowPower` (hạ DPR 2 → 1,25, thưa hạt/sao) đã
 * viết xong ở cảnh Hệ Mặt Trời/Ngân Hà nhưng chỉ khối xem trước trang
 * chủ truyền vào — trang công cụ chính không ai bật, nên điện thoại
 * tầm trung chạy DPR 2 với ~57k điểm hạt. Hook này là tín hiệu dùng
 * chung để mọi trang/cảnh tự quyết, thay vì mỗi nơi tự đoán một kiểu.
 *
 * Ngưỡng BẢO THỦ có chủ đích — làm mờ hình trên máy mạnh là lỗi tệ hơn
 * giật nhẹ trên máy yếu, vì người dùng máy mạnh nhìn thấy ngay:
 *
 * - Chỉ xét thiết bị cảm ứng (`pointer: coarse`): desktop/laptop kể cả
 *   màn cảm ứng vẫn có GPU rời/tích hợp đủ sức ở DPR 2.
 * - Và phải có bằng chứng phần cứng yếu: ≤ 4 nhân logic, HOẶC
 *   `deviceMemory` ≤ 4 GB (Chrome chỉ báo tối đa 8, Safari không báo).
 * - iPhone/iPad: 6 nhân, không báo deviceMemory → KHÔNG bật, hình giữ
 *   nguyên độ nét. Điện thoại Android 8 nhân RAM 6–8 GB → không bật.
 *   Máy 4 nhân hoặc RAM ≤ 4 GB → bật.
 *
 * Bề ngang màn hình cố ý KHÔNG phải điều kiện độc lập: điện thoại hẹp
 * mà mạnh (mọi flagship) không được bị hạ chất lượng chỉ vì hẹp.
 */

export type LowPowerSignals = {
  /** Con trỏ chính là cảm ứng (điện thoại/máy tính bảng). */
  coarsePointer: boolean;
  /** `navigator.hardwareConcurrency` — undefined nếu trình duyệt giấu. */
  hardwareConcurrency?: number;
  /** `navigator.deviceMemory` (GB, Chrome) — undefined ở Safari/Firefox. */
  deviceMemory?: number;
};

/** Thuần tuý để test khoá ngưỡng mà không cần trình duyệt. */
export function isLowPowerDevice(signals: LowPowerSignals): boolean {
  if (!signals.coarsePointer) return false;
  const fewCores =
    signals.hardwareConcurrency !== undefined &&
    signals.hardwareConcurrency <= 4;
  const littleMemory =
    signals.deviceMemory !== undefined && signals.deviceMemory <= 4;
  return fewCores || littleMemory;
}

function readSignals(): LowPowerSignals {
  const nav = navigator as Navigator & { deviceMemory?: number };
  return {
    coarsePointer: window.matchMedia("(pointer: coarse)").matches,
    hardwareConcurrency: nav.hardwareConcurrency,
    deviceMemory: nav.deviceMemory,
  };
}

let cached: boolean | null = null;

function subscribe(onChange: () => void) {
  const mq = window.matchMedia("(pointer: coarse)");
  const handler = () => {
    cached = null;
    onChange();
  };
  mq.addEventListener("change", handler);
  return () => mq.removeEventListener("change", handler);
}

function getSnapshot(): boolean {
  if (cached === null) cached = isLowPowerDevice(readSignals());
  return cached;
}

function getServerSnapshot(): boolean {
  return false;
}

/**
 * `true` khi máy thuộc nhóm yếu theo ngưỡng bảo thủ ở trên. False khi
 * render phía server; cảnh 3D vốn nạp động `ssr: false` nên giá trị
 * thật có ngay ở khung đầu phía client.
 */
export function useLowPower(): boolean {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}

/**
 * Sân khấu gọn cho điện thoại (2026-12-21, ảnh máy thật Linh: Ngân Hà
 * tải lâu + panel/nhãn che mô hình): máy mạnh 8 nhân không bật
 * `lowPower` nên điện thoại chạy đủ ~102k hạt ở DPR 2 như desktop —
 * sinh hạt đồng bộ chặn luồng chính ~1 giây và GPU di động tô chồng
 * hạt cộng dồn ở 2× điểm ảnh. `compact` là tầng giữa: cảm ứng +
 * bề ngang ≤ 820px thì thưa hạt vừa, trần DPR 1,5, panel một hàng,
 * ẩn nhãn phụ. Desktop và máy tính bảng lớn giữ nguyên chất lượng.
 */
let cachedCompact: boolean | null = null;

function subscribeCompact(onChange: () => void) {
  const queries = [
    window.matchMedia("(pointer: coarse)"),
    window.matchMedia("(max-width: 820px)"),
  ];
  const handler = () => {
    cachedCompact = null;
    onChange();
  };
  queries.forEach((mq) => mq.addEventListener("change", handler));
  return () =>
    queries.forEach((mq) => mq.removeEventListener("change", handler));
}

function getCompactSnapshot(): boolean {
  if (cachedCompact === null) {
    cachedCompact =
      window.matchMedia("(pointer: coarse)").matches &&
      window.matchMedia("(max-width: 820px)").matches;
  }
  return cachedCompact;
}

export function useCompactStage(): boolean {
  return useSyncExternalStore(
    subscribeCompact,
    getCompactSnapshot,
    getServerSnapshot,
  );
}

/**
 * Trần DPR dùng chung cho các cảnh không phải flagship (TOOL-05):
 * máy thường 1,75 (atom/hub-card đã dùng mức này — chênh lệch so với
 * 2 gần như không thấy, số điểm ảnh dựng giảm ~23%), máy yếu 1,25
 * khớp mức `lowPower` của Hệ Mặt Trời/Ngân Hà.
 */
export function stageDpr(lowPower: boolean): [number, number] {
  return lowPower ? [1, 1.25] : [1, 1.75];
}

/**
 * Trần DPR cho trang chi tiết một mô hình (Thế giới vi mô + DNA,
 * 2026-12-17): một canvas duy nhất toàn màn hình nên nâng lên 2 như
 * Hệ Mặt Trời/Ngân Hà — cạnh mô hình và dấu thụ thể nét hơn rõ trên
 * màn retina. Thẻ hub giữ 1,75 vì nhiều canvas cùng lúc. Máy yếu
 * vẫn 1,25.
 */
export function detailDpr(lowPower: boolean): [number, number] {
  return lowPower ? [1, 1.25] : [1, 2];
}
