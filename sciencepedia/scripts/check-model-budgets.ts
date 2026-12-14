import { readdirSync, statSync } from "node:fs";
import path from "node:path";

import { assetUrl } from "../src/lib/asset";
import { CELL_TYPES } from "../src/lib/cell/cell-types";
import {
  MODEL_BUDGET,
  checkModelBudgets,
  formatBytes,
  modelAssetKey,
  type ModelSizeEntry,
} from "../src/lib/glb-assets";
import { MICRO_MODELS } from "../src/lib/micro-world";

/**
 * Kiểm ngân sách dung lượng GLB Thế giới vi mô — CHỈ ĐỌC (P1-5).
 *
 *   npm run models:budget              # tệp cục bộ trong assets/models/
 *   npm run models:budget -- --remote  # đo khoá đang chạy trên R2 (HEAD công khai)
 *   npm run models:budget -- --remote --strict   # CẢNH cũng làm đỏ
 *
 * Ngân sách và lý do của từng ngưỡng: `MODEL_BUDGET` trong
 * `src/lib/glb-assets.ts` (chốt từ số đo 32 mô hình ngày 2026-12-14:
 * tổng 24,63 MiB, trung vị 551 KB, lớn nhất ~3,23 MiB).
 *
 * `--remote` không cần khoá R2: nó HEAD đúng URL công khai mà trình
 * duyệt gọi, nên đo được cả `Content-Type` thật — lượt đo đầu tiên
 * (2026-12-14) thấy 7 mô hình mang `Content-Type: undefined` và không
 * mô hình nào có `Cache-Control`, dấu vết của pipeline ngoài repo cũ.
 * Tải lên lại qua `assets:upload` sẽ sửa cả hai.
 */

async function remoteEntries(): Promise<{
  entries: ModelSizeEntry[];
  notes: string[];
}> {
  const ids = new Set<string>([
    ...MICRO_MODELS.map((m) => m.id),
    ...CELL_TYPES.map((t) => t.id),
  ]);
  const entries: ModelSizeEntry[] = [];
  const notes: string[] = [];

  for (const id of [...ids].sort()) {
    const key = modelAssetKey(id);
    try {
      // Thử lại một lần: HEAD qua mạng chập chờn hỏng lẻ tẻ, mà một
      // mô hình "không HEAD được" bị ghi CHẶN thì báo cáo đỏ oan.
      const head = () =>
        fetch(assetUrl(key), { method: "HEAD", cache: "no-store" });
      const response = await head().catch(() => head());
      if (!response.ok) {
        notes.push(`CHẶN: ${key} trả HTTP ${response.status} — khoá đăng ký không có tệp.`);
        continue;
      }
      const bytes = Number(response.headers.get("content-length") ?? "0");
      entries.push({ key, bytes });
      const type = response.headers.get("content-type");
      if (type !== "model/gltf-binary") {
        notes.push(
          `CẢNH: ${key} Content-Type là ${type ?? "(thiếu)"}, không phải model/gltf-binary — tải lên lại qua assets:upload.`,
        );
      }
      if (!response.headers.get("cache-control")) {
        notes.push(`CẢNH: ${key} không có Cache-Control — tải lên lại qua assets:upload.`);
      }
    } catch (error) {
      notes.push(
        `CHẶN: không HEAD được ${key} (${error instanceof Error ? error.message : error}).`,
      );
    }
  }
  return { entries, notes };
}

function localEntries(): ModelSizeEntry[] | null {
  const dir = path.resolve(process.cwd(), "assets", "models");
  let names: string[];
  try {
    names = readdirSync(dir).filter((n) => n.toLowerCase().endsWith(".glb"));
  } catch {
    return null;
  }
  return names
    .sort()
    .map((name) => ({
      key: `models/${name}`,
      bytes: statSync(path.join(dir, name)).size,
    }));
}

async function main() {
  const remote = process.argv.includes("--remote");
  const strict = process.argv.includes("--strict");

  let entries: ModelSizeEntry[];
  let notes: string[] = [];
  if (remote) {
    ({ entries, notes } = await remoteEntries());
    console.log(`=== Ngân sách GLB — đo trên R2 công khai (${entries.length} mô hình) ===\n`);
  } else {
    const local = localEntries();
    if (!local || local.length === 0) {
      console.error(
        "Không có tệp .glb nào trong assets/models/. " +
          "Đặt mô hình đã nén vào đó, hoặc đo kho đang chạy: npm run models:budget -- --remote",
      );
      process.exitCode = 1;
      return;
    }
    entries = local;
    console.log(`=== Ngân sách GLB — tệp cục bộ assets/models/ (${entries.length} mô hình) ===\n`);
  }

  for (const entry of [...entries].sort((a, b) => b.bytes - a.bytes)) {
    const mark =
      entry.bytes > MODEL_BUDGET.perModelMaxBytes
        ? "CHẶN"
        : entry.bytes > MODEL_BUDGET.perModelTargetBytes
          ? "CẢNH"
          : "ok  ";
    console.log(`${mark} ${entry.key.padEnd(48)} ${formatBytes(entry.bytes).padStart(10)}`);
  }

  const { totalBytes, findings } = checkModelBudgets(entries);
  console.log(
    `\nTổng ${entries.length} mô hình: ${formatBytes(totalBytes)} ` +
      `(mục tiêu ≤ ${formatBytes(MODEL_BUDGET.totalTargetBytes)}, trần ${formatBytes(MODEL_BUDGET.totalMaxBytes)}; ` +
      `mỗi mô hình mục tiêu ≤ ${formatBytes(MODEL_BUDGET.perModelTargetBytes)}, trần ${formatBytes(MODEL_BUDGET.perModelMaxBytes)})`,
  );
  for (const note of notes) console.log(note);
  for (const finding of findings) console.log(`${finding.level}: ${finding.message}`);

  const blocked =
    findings.some((f) => f.level === "CHẶN") ||
    notes.some((n) => n.startsWith("CHẶN"));
  const warned =
    findings.some((f) => f.level === "CẢNH") ||
    notes.some((n) => n.startsWith("CẢNH"));
  if (blocked || (strict && warned)) process.exitCode = 1;
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
