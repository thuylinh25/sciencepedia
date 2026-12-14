import { createHash } from "node:crypto";
import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";

import { assetUrl } from "../src/lib/asset";
import {
  ASSET_MIME,
  PLAIN_MODEL_KEY,
  cacheControlForKey,
  checkModelBudgets,
  formatBytes,
  hashedModelKey,
  isHashedModelKey,
} from "../src/lib/glb-assets";
import { HASHED_VARIANT } from "../src/lib/image-variants";
import { BUCKET, missingEnv, put } from "./r2-client";

/**
 * Đẩy thư mục dàn `assets/` lên bucket Cloudflare R2.
 *
 *   npm run assets:upload                    # chạy khô, chỉ liệt kê
 *   npm run assets:upload -- --write         # thực thi
 *   npm run assets:upload -- --write covers  # chỉ một nhánh
 *
 * Đường dẫn tương đối trong `assets/` trở thành khoá trong bucket, y nguyên:
 * `assets/covers/x.webp` → `covers/x.webp`.
 *
 * Ngoại lệ duy nhất: mô hình GLB ở `assets/models/<id>.glb` được đẩy dưới
 * khoá có dấu vân nội dung `models/<id>.<sha256 10 ký tự>.glb` (kiểm toán
 * P1-5, cùng khuôn human-atlas) và script in dòng đăng ký để dán vào
 * `MODEL_KEY_OVERRIDES` trong `src/lib/glb-assets.ts` + trường `model`
 * của `cell-types.json`. Đẩy tệp TRƯỚC, đổi hằng số SAU. Quy trình đầy
 * đủ: `docs/process/micro-world-glb-pipeline.md`.
 *
 * ## Vì sao chạy khô là mặc định
 *
 * Theo lệ của `publish`, `covers:build` và `sky:seed`. Ghi đè một tệp trên R2
 * không có nút hoàn tác: bucket này không bật versioning, nên tệp cũ biến mất
 * ngay khi tệp mới lên. In ra trước, ghi sau.
 */

/**
 * Đệm bao lâu tuỳ tên tệp có mang dấu vân nội dung hay không.
 *
 * Biến thể do `images:variants` dựng mang dấu vân (`sky/m31.3f2a9c1e-640.webp`):
 * ảnh đổi thì tên đổi, tệp cũ không bị ghi đè, nên đệm `immutable` một năm là
 * đúng. Đây là gần như toàn bộ lượt tải ảnh của trang.
 *
 * Mọi tệp khác (bìa gốc `covers/<slug>.webp`…) là tên theo CHỖ: sửa bìa là ghi
 * đè đúng khoá cũ. Đặt một năm ở đó thì bản cũ sống trong trình duyệt lâu hơn
 * trí nhớ người sửa — "máy tôi thấy ảnh mới, máy anh thấy ảnh cũ". Giữ một ngày.
 * Lý do đầy đủ: `HASHED_VARIANT` trong `src/lib/image-variants.ts`.
 */
function cacheControl(key: string): string {
  return cacheControlForKey(key, HASHED_VARIANT.test(key));
}

/**
 * Khoá đích của một tệp trong `assets/`. Mọi tệp giữ nguyên đường dẫn,
 * trừ GLB mô hình tên trơn: khoá đích mang dấu vân nội dung để đệm
 * `immutable` được và không bao giờ ghi đè bản đang chạy. Tệp đã mang
 * dấu vân sẵn trong tên thì giữ nguyên.
 */
function targetKey(key: string, body: Buffer): string {
  const plain = PLAIN_MODEL_KEY.exec(key);
  if (!plain) return key;
  const id = key.slice("models/".length, -".glb".length);
  return hashedModelKey(id, createHash("sha256").update(body).digest("hex"));
}

/**
 * Đuôi tệp nào không có mặt ở đây thì script bỏ qua, không đẩy.
 *
 * **Cố ý không có `.svg`.** `src/lib/storage.ts` đã chốt: SVG chạy được script
 * nên không đưa lên kho công khai. Ở đây còn một lý do thứ hai — SVG trong
 * `assets/covers/` là BẢN VẼ NGUỒN để sửa bằng mắt, trang chỉ dùng WebP. Đưa
 * nguồn lên kho phát hành là trộn hai thứ khác vai.
 */
const MIME = ASSET_MIME;

/** Tệp nào đã lên thì công khai đọc được — kiểm bằng chính URL người dùng gọi. */
async function verify(key: string, size: number): Promise<string> {
  const response = await fetch(assetUrl(key), { cache: "no-store" });
  if (!response.ok) return `✗ công khai trả HTTP ${response.status}`;
  const length = Number(response.headers.get("content-length") ?? "0");
  return length === size ? "✓" : `✗ lệch cỡ: R2 ${length}b, cục bộ ${size}b`;
}

function walk(dir: string, base: string): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walk(full, base));
    else out.push(path.relative(base, full).split(path.sep).join("/"));
  }
  return out;
}

async function main() {
  const argv = process.argv.slice(2);
  const write = argv.includes("--write");
  const only = argv.filter((a) => !a.startsWith("--"));

  // Chạy khô không chạm R2 nên không đòi khoá — xem được kế hoạch đẩy
  // (kể cả khoá có dấu vân của GLB) từ một bản clone chưa cấu hình .env.
  const missing = write ? missingEnv() : [];
  if (missing.length > 0) {
    console.error(`Thiếu trong .env: ${missing.join(", ")}`);
    process.exitCode = 1;
    return;
  }

  const base = path.resolve(process.cwd(), "assets");
  let keys: string[];
  try {
    keys = walk(base, base).sort();
  } catch {
    console.error(
      "Không có thư mục `assets/`. Chạy `npm run images:variants` hoặc `covers:build` trước.",
    );
    process.exitCode = 1;
    return;
  }
  if (only.length > 0) {
    keys = keys.filter((key) => only.some((prefix) => key.startsWith(prefix)));
  }

  console.log(
    write
      ? `=== THỰC THI === bucket ${BUCKET}\n`
      : `=== CHẠY KHÔ (thêm --write để ghi) ===${BUCKET ? ` bucket ${BUCKET}` : ""}\n`,
  );

  let done = 0;
  let skipped = 0;
  const modelEntries: { key: string; bytes: number }[] = [];
  const registrations: string[] = [];

  for (const key of keys) {
    const file = path.join(base, ...key.split("/"));
    const body = readFileSync(file);
    const size = statSync(file).size;
    const contentType = MIME[path.extname(key).toLowerCase()];

    if (!contentType) {
      skipped += 1;
      const reason =
        path.extname(key).toLowerCase() === ".svg"
          ? "SVG là bản vẽ nguồn, không đẩy lên kho công khai"
          : "không biết kiểu MIME";
      console.log(`${key.padEnd(52)} BỎ QUA — ${reason}`);
      continue;
    }

    const dest = targetKey(key, body);
    if (dest !== key || isHashedModelKey(dest)) {
      modelEntries.push({ key: dest, bytes: size });
    }
    if (dest !== key) {
      const id = key.slice("models/".length, -".glb".length);
      registrations.push(
        `  "${id}": "${dest}",  // MODEL_KEY_OVERRIDES + cell-types.json "model"`,
      );
    }

    const kb = String(Math.round(size / 1024)).padStart(5);
    process.stdout.write(
      `${(dest === key ? key : `${key} → ${dest}`).padEnd(52)} ${kb} KB  `,
    );

    // Trần cứng mỗi mô hình chặn TRƯỚC khi ghi, không báo sau khi đã lên.
    const overHardCap =
      isHashedModelKey(dest) &&
      checkModelBudgets([{ key: dest, bytes: size }]).findings.some(
        (f) => f.level === "CHẶN",
      );
    if (overHardCap) {
      skipped += 1;
      process.exitCode = 1;
      console.log("CHẶN — vượt trần cứng mỗi mô hình, không đẩy (xem ngân sách ở cuối)");
      continue;
    }

    if (!write) {
      console.log("→ sẽ đẩy");
      continue;
    }

    try {
      await put(dest, body, {
        "content-type": contentType,
        "cache-control": cacheControl(dest),
      });
      const result = await verify(dest, size);
      if (result === "✓") done += 1;
      else process.exitCode = 1;
      console.log(result);
    } catch (error) {
      process.exitCode = 1;
      console.log(`LỖI — ${error instanceof Error ? error.message : error}`);
    }
  }

  // Ngân sách GLB của đợt đẩy này (trần mỗi mô hình; tổng kho kiểm bằng
  // `npm run models:budget -- --remote` vì ở đây chỉ thấy tệp cục bộ).
  if (modelEntries.length > 0) {
    const { findings } = checkModelBudgets(modelEntries);
    for (const f of findings.filter((x) => !x.message.startsWith("Tổng"))) {
      console.log(`${f.level}: ${f.message}`);
      if (f.level === "CHẶN") process.exitCode = 1;
    }
    console.log(
      `GLB trong đợt này: ${modelEntries.length} mô hình, ${formatBytes(modelEntries.reduce((n, e) => n + e.bytes, 0))}.`,
    );
  }
  if (registrations.length > 0) {
    console.log(
      `\nĐăng ký khoá mới (đẩy tệp xong mới dán — xem docs/process/micro-world-glb-pipeline.md):\n${registrations.join("\n")}`,
    );
  }

  console.log(
    write
      ? `\n${done} tệp đã lên và kiểm xong, ${skipped} bỏ qua.`
      : `\n${keys.length - skipped} tệp chờ đẩy, ${skipped} bỏ qua. Thêm --write để ghi.`,
  );
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
