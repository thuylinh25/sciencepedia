/**
 * Đệm ảnh thu nhỏ của góc nhìn trong IndexedDB của trình duyệt.
 *
 * Ảnh chụp từ chính mô hình ở client (anatomy-scene, "Ảnh thu nhỏ của góc
 * nhìn"): mỗi ảnh là một lượt vẽ cả mô hình (~150 ms trên GPU tích hợp) và cần
 * gần đủ hình học. Không đệm thì MỖI lần mở lưới chụp lại cả trăm ảnh — người
 * đọc nhìn "Đang dựng ảnh…" hàng chục giây (2026-10-21). Đệm theo khoá nội
 * dung nên lần sau hiện ngay, không phải tải khối chỉ để chụp.
 *
 * Khoá = phiên bản dữ liệu + dấu vân NỘI DUNG mô hình (`computeAtlasPrint`)
 * + định nghĩa góc nhìn + mã mảnh của nó: đổi một trong số đó thì ảnh cũ tự
 * bị bỏ. Đổi CÁCH VẼ ảnh (vật liệu, khung, cỡ) thì code không tự biết — tăng
 * `THUMB_STYLE`.
 *
 * Mọi lỗi (chế độ riêng tư, chặn dữ liệu trang) đều nuốt: thiếu đệm chỉ là chụp lại.
 */

import { assetUrl } from "@/lib/asset";

import type { Part } from "./anatomy";
import { HUMAN_ATLAS_DATA_VERSION } from "./assets";
import prebaked from "./thumbnails.generated.json";

/**
 * Tăng khi đổi cách `renderThumbnail` vẽ — ảnh đệm cũ sẽ bị bỏ. Tăng rồi thì
 * chụp sẵn lại (`npm run atlas:thumbs`), không thì mọi thẻ về chụp ở client.
 */
export const THUMB_STYLE = 7;

/*
 * Ảnh chụp sẵn trên R2 (2026-10-21). Đệm IndexedDB chỉ giúp lần SAU: lần đầu
 * một trình duyệt mở lưới vẫn phải tải gần đủ hình học rồi vẽ ~180 ảnh, ~1 ảnh/s
 * trên GPU tích hợp. `scripts/bake-atlas-thumbnails.ts` chụp tất cả bằng chính
 * cảnh này (trình duyệt headless, GPU thật), đẩy lên R2 theo dấu vân nội dung
 * và ghi bản kê dưới đây. Cảnh chỉ dùng ảnh có khoá khớp `thumbKey` — góc nhìn
 * hay dữ liệu đổi mà chưa chụp lại thì thẻ ấy tự về chụp ở client, không sai ảnh.
 */
const PREBAKED = prebaked as Record<string, { key: string; file: string }>;

/** URL ảnh chụp sẵn của một góc nhìn, nếu khoá còn khớp. */
export function prebakedThumbnail(id: string, key: string | null): string | null {
  const entry = PREBAKED[id];
  return entry && key && entry.key === key ? assetUrl(`human-atlas/thumbs/${entry.file}`) : null;
}

const DB = "sciencepedia-atlas";
const STORE = "thumbnails";

type Entry = { id: string; key: string; url: string };

/** FNV-1a 32 bit — đủ để phân biệt phiên bản, không dùng cho bảo mật. */
export function fingerprint(text: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(36);
}

/**
 * Dấu vân NỘI DUNG của mô hình lắp ráp — đoạn giữa của `thumbKey`, tính
 * chung một chỗ cho cảnh (`anatomy-scene`) và script kiểm (`check-thumb-keys`)
 * để hai nơi không lệch nhau lần nữa.
 *
 * Chỉ gồm thứ quyết định HÌNH: mã mảnh, hệ (→ màu vật liệu), nhóm màu, số
 * đỉnh/mặt và khung bao hình học của từng mảnh, cộng phiên bản dữ liệu và
 * tổng số mảnh. KHÔNG gồm cách ĐÓNG GÓI phát hành — URL/dung lượng/độ nén
 * của khối, số khối, vị trí mảnh trong khối: đóng gói lại mà hình học giữ
 * nguyên thì ảnh cũ vẫn đúng.
 *
 * ## Vì sao (sự cố 2026-12-09)
 *
 * Công thức cũ cho URL + gzip + bytes của mọi khối vào dấu vân. Đợt gom
 * khối theo hệ 2026-12-08 (kiểm toán C1) đổi cả ba thứ đó trong khi hình
 * học từng mảnh khớp từng byte với bản cũ — dấu vân đổi theo, MỌI khoá lệch
 * bản kê (kiểm bằng script: 0/214 khớp) và cả thư viện góc nhìn rơi về tự
 * chụp ở client, ~1 ảnh/giây. Ảnh nướng sẵn vẫn đúng; chỉ khoá là sai.
 */
export function computeAtlasPrint(parts: readonly Part[]): string {
  const identity = parts
    .map((p) => [p.id, p.system, p.group ?? "", p.vertexCount, p.indexCount, p.bounds] as const)
    .sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0));
  return fingerprint(
    JSON.stringify([HUMAN_ATLAS_DATA_VERSION, parts.length, fingerprint(JSON.stringify(identity))]),
  );
}

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE, { keyPath: "id" });
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

/** Ảnh đệm còn khớp khoá, theo id góc nhìn. */
export async function readThumbnails(keyOf: (id: string) => string | null): Promise<Map<string, string>> {
  const found = new Map<string, string>();
  try {
    const db = await open();
    const all = await new Promise<Entry[]>((resolve, reject) => {
      const request = db.transaction(STORE, "readonly").objectStore(STORE).getAll();
      request.onsuccess = () => resolve(request.result as Entry[]);
      request.onerror = () => reject(request.error);
    });
    db.close();
    for (const entry of all) {
      if (entry && keyOf(entry.id) === entry.key) found.set(entry.id, entry.url);
    }
  } catch {
    // Không đọc được đệm: chụp lại từ đầu.
  }
  return found;
}

export async function writeThumbnail(id: string, key: string, url: string): Promise<void> {
  try {
    const db = await open();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE, "readwrite");
      tx.objectStore(STORE).put({ id, key, url } satisfies Entry);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // Đệm đầy / bị chặn: lần sau chụp lại.
  }
}
