"use client";

import { GLTFLoader, type GLTF } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";

import {
  finishModelBytes,
  reportModelBytes,
} from "@/lib/model-load-progress";

/**
 * Đường tải GLB dùng chung cho mọi mô hình vi mô (trang chi tiết,
 * thẻ hub, DNA): fetch đọc theo chunk để báo tiến độ BYTE thật
 * (`model-load-progress.ts`) thay vì đếm tệp của LoadingManager —
 * một GLB 3,39 MB như Tế bào thực vật trước đây đứng 0% tới khi
 * xong. Fetch mặc định dùng đệm HTTP của trình duyệt; khoá mô hình
 * mang dấu vân nội dung + `immutable` một năm (glb-assets.ts) nên
 * lần mở sau lấy từ đệm, không tải lại.
 *
 * Cache promise theo URL như cache của useLoader trước đây: thẻ hub
 * và trang chi tiết dùng chung một bản parse, mỗi nơi tự clone cây
 * mô hình trước khi sửa vật liệu.
 */

type Entry = {
  status: "pending" | "done" | "error";
  promise: Promise<GLTF>;
  value?: GLTF;
  error?: unknown;
};

const cache = new Map<string, Entry>();

async function fetchAndParse(url: string): Promise<GLTF> {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Tải mô hình thất bại: HTTP ${response.status} ${url}`);
  }
  const total = Number(response.headers.get("content-length") ?? 0);
  let buffer: ArrayBuffer;
  if (response.body) {
    const reader = response.body.getReader();
    const chunks: Uint8Array[] = [];
    let loaded = 0;
    reportModelBytes(url, 0, total);
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      chunks.push(value);
      loaded += value.byteLength;
      reportModelBytes(url, loaded, total);
    }
    const merged = new Uint8Array(loaded);
    let offset = 0;
    for (const chunk of chunks) {
      merged.set(chunk, offset);
      offset += chunk.byteLength;
    }
    buffer = merged.buffer;
  } else {
    buffer = await response.arrayBuffer();
  }
  const loader = new GLTFLoader();
  loader.setMeshoptDecoder(MeshoptDecoder);
  return loader.parseAsync(buffer, url);
}

function entryFor(url: string): Entry {
  let entry = cache.get(url);
  if (!entry) {
    const promise = fetchAndParse(url)
      .then((value) => {
        entry!.status = "done";
        entry!.value = value;
        return value;
      })
      .catch((error: unknown) => {
        entry!.status = "error";
        entry!.error = error;
        // Lỗi mạng thoáng qua không được đóng đinh vào cache cả phiên.
        cache.delete(url);
        throw error;
      })
      .finally(() => finishModelBytes(url));
    entry = { status: "pending", promise };
    cache.set(url, entry);
  }
  return entry;
}

/** Nạp GLB theo kiểu Suspense: treo promise khi đang tải, ném lỗi
 * khi hỏng (SceneErrorBoundary bắt), trả bản parse khi xong. */
export function useGltf(url: string): GLTF {
  const entry = entryFor(url);
  if (entry.status === "done") return entry.value!;
  if (entry.status === "error") throw entry.error;
  throw entry.promise;
}

/** Tải trước không treo render (intro DNA). */
export function preloadGltf(url: string): void {
  void entryFor(url).promise.catch(() => {});
}
