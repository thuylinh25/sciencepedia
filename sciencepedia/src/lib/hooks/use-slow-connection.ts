"use client";

import { useSyncExternalStore } from "react";

/**
 * Nhận diện kết nối chậm/tiết kiệm dữ liệu cho tải nặng theo yêu cầu
 * (PERF-08, kiểm toán UX 2026-12-15): Atlas tải đầu ~5,2 MB dữ liệu
 * 3D ngay khi mở trang. Người bật Save-Data đã nói rõ muốn ít dữ
 * liệu; người ở mạng 2G/3G hiệu dụng phải chờ lâu và tốn dữ liệu di
 * động. Hook này là tín hiệu dùng chung để bề mặt tải nặng hoãn tải
 * tới khi người đọc bấm xác nhận, thay vì tự tải ngay.
 *
 * Ngưỡng BẢO THỦ: chỉ `saveData` hoặc `effectiveType` thuộc
 * slow-2g/2g/3g mới tính là chậm. `4g` (kể cả 4G yếu mà trình duyệt
 * vẫn báo 4g), trình duyệt không có Network Information API
 * (Safari/Firefox) → false, giữ nguyên hành vi tải ngay như cũ.
 */

export type ConnectionSignals = {
  /** `navigator.connection.saveData` — người dùng bật tiết kiệm dữ liệu. */
  saveData?: boolean;
  /** `navigator.connection.effectiveType`: slow-2g | 2g | 3g | 4g. */
  effectiveType?: string;
};

/** Thuần tuý để test khoá ngưỡng mà không cần trình duyệt. */
export function isSlowConnection(signals: ConnectionSignals): boolean {
  if (signals.saveData) return true;
  return (
    signals.effectiveType === "slow-2g" ||
    signals.effectiveType === "2g" ||
    signals.effectiveType === "3g"
  );
}

type NetworkInformationLike = ConnectionSignals & {
  addEventListener?: (type: "change", listener: () => void) => void;
  removeEventListener?: (type: "change", listener: () => void) => void;
};

function connection(): NetworkInformationLike | undefined {
  return (navigator as Navigator & { connection?: NetworkInformationLike })
    .connection;
}

let cached: boolean | null = null;

function subscribe(onChange: () => void) {
  const conn = connection();
  if (!conn?.addEventListener) return () => {};
  const handler = () => {
    cached = null;
    onChange();
  };
  conn.addEventListener("change", handler);
  return () => conn.removeEventListener?.("change", handler);
}

function getSnapshot(): boolean {
  if (cached === null) {
    const conn = connection();
    cached = conn ? isSlowConnection(conn) : false;
  }
  return cached;
}

function getServerSnapshot(): boolean {
  return false;
}

/**
 * `true` khi Save-Data bật hoặc mạng hiệu dụng ≤3G. False khi render
 * phía server; giá trị thật có ngay ở khung đầu phía client
 * (useSyncExternalStore đọc snapshot đồng bộ lúc hydrate) nên bề
 * mặt tải nặng kịp hoãn trước khi effect tải chạy.
 */
export function useSlowConnection(): boolean {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}
