import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import sharp from "sharp";

import {
  EPIC_LIST_URL,
  EPIC_MANIFEST_KEY,
  EPIC_PREFIX,
  isEpicImage,
  latestDayOnly,
  mirrorKey,
  nasaImageUrl,
  type EpicImage,
  type EpicManifest,
} from "../src/lib/epic";
import { listKeys, missingEnv, put } from "./r2-client";

/**
 * Chép bộ ảnh EPIC mới nhất của NASA về R2 cho /earth-live.
 *
 *   npm run epic:mirror                 # chạy khô: tải, đổi WebP, in ra, không ghi R2
 *   npm run epic:mirror -- --out <dir>  # chạy khô, kèm ghi kết quả ra thư mục
 *   npm run epic:mirror -- --write      # ghi R2 (workflow mirror-epic.yml)
 *
 * Ảnh lên trước, bản kê lên SAU CÙNG: hỏng giữa chừng thì bản kê cũ vẫn trỏ
 * vào bộ ảnh cũ còn nguyên. Không xoá gì — một ngày chừng 1 MB.
 */

const write = process.argv.includes("--write");
const outAt = process.argv.indexOf("--out");
const out = outAt > 0 ? process.argv[outAt + 1] : undefined;

async function download(url: string): Promise<Buffer> {
  for (let attempt = 1; ; attempt++) {
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(60_000) });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      return Buffer.from(await response.arrayBuffer());
    } catch (error) {
      if (attempt >= 4) throw new Error(`Không tải được ${url}: ${String(error)}`);
      await new Promise((resolve) => setTimeout(resolve, 2000 * 2 ** attempt));
    }
  }
}

async function save(key: string, body: Buffer, type: string, cache: string) {
  if (out) {
    const file = path.join(out, key);
    mkdirSync(path.dirname(file), { recursive: true });
    writeFileSync(file, body);
  }
  if (write) await put(key, body, { "content-type": type, "cache-control": cache });
}

async function main() {
  const missing = write ? missingEnv() : [];
  if (missing.length > 0) throw new Error(`Thiếu biến môi trường: ${missing.join(", ")}`);

  const payload: unknown = JSON.parse((await download(EPIC_LIST_URL)).toString("utf8"));
  if (!Array.isArray(payload) || !payload.every(isEpicImage)) {
    throw new Error("Danh sách EPIC không đúng dạng");
  }
  const day = latestDayOnly(payload);
  if (day.length === 0) throw new Error("NASA trả danh sách rỗng — giữ nguyên bản kê cũ");

  const existing = new Set(write ? await listKeys(EPIC_PREFIX) : []);
  const images: EpicImage[] = [];
  let bytes = 0;
  let uploaded = 0;

  for (const [index, item] of day.entries()) {
    const key = mirrorKey(item);
    const entry: EpicImage = {
      identifier: item.identifier,
      caption: item.caption,
      image: item.image,
      date: item.date,
      version: item.version,
      key,
    };
    // Khung đầu luôn tải lại: ảnh lót nhúng trong bản kê dựng từ nó.
    if (index === 0 || !existing.has(key)) {
      const source = await download(nasaImageUrl(item));
      if (index === 0) {
        const thumb = await sharp(source).resize(120).webp({ quality: 60 }).toBuffer();
        entry.thumb = `data:image/webp;base64,${thumb.toString("base64")}`;
      }
      if (!existing.has(key)) {
        const webp = await sharp(source).webp({ quality: 84 }).toBuffer();
        await save(key, webp, "image/webp", "public, max-age=31536000, immutable");
        bytes += webp.length;
        uploaded += 1;
      }
    }
    images.push(entry);
  }

  const manifest: EpicManifest = { checkedAt: new Date().toISOString(), images };
  await save(
    EPIC_MANIFEST_KEY,
    Buffer.from(JSON.stringify(manifest)),
    "application/json; charset=utf-8",
    "public, max-age=900",
  );
  console.log(
    `${day[0].date.slice(0, 10)}: ${day.length} khung, ${uploaded} ảnh mới (${Math.round(bytes / 1024)} KB)` +
      (write ? " — đã ghi R2" : " — chạy khô, thêm --write để ghi R2"),
  );
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
