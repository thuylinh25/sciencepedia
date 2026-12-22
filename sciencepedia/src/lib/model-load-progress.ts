/**
 * Tiến độ tải mô hình theo BYTE thật (Linh 2026-12-22: Tế bào thực
 * vật 3,39 MB đứng "Đang tải mô hình… 0%" rất lâu). Store
 * `useProgress` của drei đếm theo SỐ TỆP của LoadingManager: một
 * GLB duy nhất thì 0% cho tới khi xong hẳn rồi nhảy 100% — không
 * phải tiến độ thật. Đường tải GLB dùng chung (`use-gltf.ts`) đọc
 * luồng fetch theo chunk và báo byte vào đây; lớp phủ tải đọc store
 * này trước, drei chỉ còn là dự phòng cho asset khác.
 *
 * Store thuần không phụ thuộc React/three để vỏ công cụ đọc được mà
 * không kéo three vào chunk đầu (PERF-05).
 */

export type ModelLoadState = {
  active: boolean;
  /** 0–100 theo byte đã nhận / tổng byte; tổng chưa biết thì giữ
   * phần trăm cuối cùng thay vì tụt về 0. */
  progress: number;
  loadedBytes: number;
  totalBytes: number;
};

const IDLE: ModelLoadState = {
  active: false,
  progress: 0,
  loadedBytes: 0,
  totalBytes: 0,
};

let state: ModelLoadState = IDLE;
const listeners = new Set<() => void>();
/** Byte theo từng URL đang tải — nhiều mô hình tải song song (intro
 * DNA) thì tiến độ là tổng byte của cả nhóm. */
const inFlight = new Map<string, { loaded: number; total: number }>();

function emit() {
  for (const fn of listeners) fn();
}

function recompute() {
  let loaded = 0;
  let total = 0;
  for (const e of inFlight.values()) {
    loaded += e.loaded;
    total += e.total;
  }
  if (inFlight.size === 0) {
    state = IDLE;
  } else {
    const progress =
      total > 0
        ? Math.min(99, Math.floor((loaded / total) * 100))
        : state.progress;
    state = { active: true, progress, loadedBytes: loaded, totalBytes: total };
  }
  emit();
}

export function reportModelBytes(
  url: string,
  loaded: number,
  total: number,
): void {
  inFlight.set(url, { loaded, total });
  recompute();
}

export function finishModelBytes(url: string): void {
  if (inFlight.delete(url)) recompute();
}

export function getModelLoadState(): ModelLoadState {
  return state;
}

export function subscribeModelLoad(fn: () => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}
