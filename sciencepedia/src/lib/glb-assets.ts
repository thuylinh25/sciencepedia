/**
 * Quy ước tệp GLB của Thế giới vi mô — một chỗ duy nhất cho tên khoá,
 * đệm, MIME và ngân sách dung lượng (kiểm toán kiến trúc 2026-12-14, P1-5).
 *
 * Trước đây pipeline GLB nằm ngoài repo: mô hình được nén và đẩy lên R2
 * bằng quy trình không ghi lại, khoá là tên theo CHỖ (`models/<id>.glb`),
 * không `Cache-Control`, và 7/32 mô hình mang `Content-Type: undefined`
 * (đo bằng HEAD ngày 2026-12-14: hemoglobin, insulin, antibody,
 * spike-protein, ribosome, atp-synthase, nucleosome). Thêm mô hình thứ 33 từ một bản clone sạch là không tái
 * lập được. Quy trình đầy đủ: `docs/process/micro-world-glb-pipeline.md`.
 *
 * ## Tên theo nội dung, như human-atlas
 *
 * Bản tải lên mới mang dấu vân nội dung trong tên:
 * `models/<id>.<sha256 10 ký tự>.glb`. Nội dung đổi → tên đổi → tệp cũ
 * không bị ghi đè, nên đệm `immutable` một năm là an toàn (cùng lý do
 * với `HASHED_VARIANT` của ảnh và khoá phiên bản của human-atlas).
 * `scripts/upload-assets.ts` tính dấu vân và in ra dòng đăng ký để dán
 * vào `MODEL_KEY_OVERRIDES` dưới đây — đẩy tệp TRƯỚC, đổi hằng số SAU.
 *
 * 32 mô hình hiện tại vẫn ở khoá trơn `models/<id>.glb` trên R2; chúng
 * chỉ chuyển sang tên có dấu vân khi được tải lên lại qua pipeline này.
 * Đệm cho khoá trơn giữ một ngày: ghi đè đúng khoá cũ mà đệm một năm
 * thì bản cũ sống trong trình duyệt lâu hơn trí nhớ người sửa.
 */

/** MIME theo đuôi tệp cho các script tải lên. `.glb` là lý do module này tồn tại. */
export const ASSET_MIME: Record<string, string> = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".avif": "image/avif",
  ".gif": "image/gif",
  ".glb": "model/gltf-binary",
  ".mp4": "video/mp4",
};

/** `models/<id>.<10 hex>.glb` — tên theo nội dung, được đệm vĩnh viễn. */
export const HASHED_MODEL_KEY = /^models\/[a-z0-9-]+\.[0-9a-f]{10}\.glb$/;

/** `models/<id>.glb` — tên theo chỗ của 32 mô hình hiện tại. */
export const PLAIN_MODEL_KEY = /^models\/[a-z0-9-]+\.glb$/;

export function isHashedModelKey(key: string): boolean {
  return HASHED_MODEL_KEY.test(key);
}

export function isModelKey(key: string): boolean {
  return HASHED_MODEL_KEY.test(key) || PLAIN_MODEL_KEY.test(key);
}

/** Khoá có dấu vân cho một mô hình, từ dấu vân sha256 (hex) của nội dung tệp. */
export function hashedModelKey(id: string, sha256Hex: string): string {
  return `models/${id}.${sha256Hex.slice(0, 10).toLowerCase()}.glb`;
}

/**
 * Khoá R2 thật của mô hình đã tải lên qua pipeline có dấu vân, theo id.
 * Rỗng nghĩa là mọi mô hình vẫn ở khoá trơn — đúng trạng thái 2026-12-14.
 * Thêm dòng ở đây SAU khi `assets:upload -- --write` in ra khoá, và sửa
 * trường `model` trong `src/lib/cell/cell-types.json` thành cùng khoá
 * (test `glb-assets.test.ts` khoá hai nơi phải khớp).
 */
export const MODEL_KEY_OVERRIDES: Record<string, string> = {
  // Mô hình sơ đồ tự dựng 2026-12-17 — khoá có dấu vân ngay từ đầu.
  adipocyte: "models/adipocyte.4e3925c5a0.glb",
  "goblet-cell": "models/goblet-cell.dd89dc6711.glb",
  "endothelial-cell": "models/endothelial-cell.5bbb8f4af8.glb",
  // Mô hình sơ đồ thực vật tự dựng 2026-12-18.
  "guard-cells": "models/guard-cells.e4bd61ab0f.glb",
  "pollen-grain": "models/pollen-grain.19f203ec37.glb",
  "xylem-vessel": "models/xylem-vessel.77f544300f.glb",
  "root-hair-cell": "models/root-hair-cell.a45f5ff2b5.glb",
  chlamydomonas: "models/chlamydomonas.3554488c12.glb",
  cyanobacterium: "models/cyanobacterium.410e50c76c.glb",
  mitochondrion: "models/mitochondrion.5c2d62bfd6.glb",
  "cell-nucleus": "models/cell-nucleus.6e6679ad6d.glb",
  "golgi-apparatus": "models/golgi-apparatus.4cd6b4fa86.glb",
  // Mô hình sơ đồ thần kinh tự dựng 2026-12-18.
  "cone-cell": "models/cone-cell.7f429fb64c.glb",
  "schwann-cell": "models/schwann-cell.e62677a8dd.glb",
  microglia: "models/microglia.ebe8238d8c.glb",
  // Mô hình sơ đồ miễn dịch/xương tự dựng 2026-12-18.
  "dendritic-cell": "models/dendritic-cell.b83cc50e4d.glb",
  "mast-cell": "models/mast-cell.4e20da76d6.glb",
  osteoblast: "models/osteoblast.e12d317793.glb",
  "ribosome-80s": "models/ribosome-80s.b9b309a548.glb",
  "endoplasmic-reticulum": "models/endoplasmic-reticulum.21f24bf442.glb",
  lysosome: "models/lysosome.8ef26bf5d8.glb",
  // 32 mô hình cũ tải lại 2026-12-22 dưới khoá dấu vân + immutable
  // (trước đây khoá trơn không Cache-Control — Linh báo tải lâu,
  // Tế bào thực vật 3,39 MB không dùng đệm).
  "animal-cell": "models/animal-cell.16576586ac.glb",
  antibody: "models/antibody.e44f70a206.glb",
  astrocyte: "models/astrocyte.e64121b9b4.glb",
  "atp-synthase": "models/atp-synthase.43c1e41c40.glb",
  bacterium: "models/bacterium.d91cc2a1ea.glb",
  basophil: "models/basophil.3f86893f37.glb",
  "cardiac-muscle": "models/cardiac-muscle.b0cb8f0091.glb",
  "chlorophyll-a": "models/chlorophyll-a.428a92a021.glb",
  chloroplast: "models/chloroplast.ab53347ce3.glb",
  dna: "models/dna.7732459bb8.glb",
  "egg-cell": "models/egg-cell.f8d9f39994.glb",
  eosinophil: "models/eosinophil.3d6352abb3.glb",
  hemoglobin: "models/hemoglobin.0e84847a30.glb",
  "herpes-simplex-virus": "models/herpes-simplex-virus.549f681c3b.glb",
  insulin: "models/insulin.9d55f33e37.glb",
  lymphocyte: "models/lymphocyte.8f537aa780.glb",
  macrophage: "models/macrophage.860412c9fb.glb",
  monocyte: "models/monocyte.50e4fef653.glb",
  neuron: "models/neuron.d1f62092a6.glb",
  nucleosome: "models/nucleosome.24ad5846a6.glb",
  oligodendrocyte: "models/oligodendrocyte.66bfb41ef4.glb",
  osteocyte: "models/osteocyte.0b8e8fcb3c.glb",
  "plant-cell": "models/plant-cell.c81f8092bc.glb",
  platelet: "models/platelet.3c774e6ecd.glb",
  "red-blood-cell": "models/red-blood-cell.1ee2d5b07c.glb",
  ribosome: "models/ribosome.857eb7ba43.glb",
  "rod-cell": "models/rod-cell.4687920081.glb",
  "skeletal-muscle": "models/skeletal-muscle.18bb8be5c4.glb",
  "smooth-muscle": "models/smooth-muscle.b1c20d8131.glb",
  sperm: "models/sperm.8d03ca0b3a.glb",
  "spike-protein": "models/spike-protein.0f8f1c7b1e.glb",
  "white-blood-cell": "models/white-blood-cell.150bedc1f0.glb",
};

/** Khoá R2 của một mô hình vi mô theo id — nơi duy nhất suy ra khoá này. */
export function modelAssetKey(id: string): string {
  return MODEL_KEY_OVERRIDES[id] ?? `models/${id}.glb`;
}

/**
 * Đệm bao lâu tuỳ tên có mang dấu vân nội dung hay không.
 * `hashedImage` là kết quả của `HASHED_VARIANT` (ảnh biến thể) — truyền
 * vào thay vì import để module này không kéo theo bản kê biến thể ảnh.
 */
export function cacheControlForKey(key: string, hashedImage = false): string {
  return hashedImage || isHashedModelKey(key)
    ? "public, max-age=31536000, immutable"
    : "public, max-age=86400";
}

/**
 * Ngân sách dung lượng GLB, chốt từ số đo thật ngày 2026-12-14 (HEAD
 * công khai trên R2, 32 mô hình): tổng 24,63 MiB, trung vị 551 KB,
 * trung bình 788 KB, lớn nhất plant-cell 3.392.100 B (~3,23 MiB),
 * 7 mô hình trên 1 MiB, 2 trên 2 MiB, không mô hình nào trên 5 MiB.
 *
 * - Mục tiêu mỗi mô hình ≤ 1 MiB: 25/32 mô hình hiện tại đã đạt; vượt
 *   là CẢNH, phải ghi lý do trong PR (chi tiết hình học thật sự cần).
 * - Trần cứng mỗi mô hình 4 MiB: trên mô hình lớn nhất hiện tại ~24%.
 *   Vượt trần là CHẶN — nén Meshopt/giảm đa giác trước, đừng nới trần
 *   cho một mô hình (xem quy trình trong docs).
 * - Tổng kho mô hình: cảnh ở 32 MiB, trần 48 MiB (~gấp đôi hiện tại).
 *   Tổng không phải chi phí một lượt xem (mỗi trang tải một mô hình)
 *   mà là phanh tăng trưởng của kho và của thẻ hub 3D.
 */
export const MODEL_BUDGET = {
  /** Mục tiêu mỗi mô hình — vượt là cảnh báo. */
  perModelTargetBytes: 1 * 1024 * 1024,
  /** Trần cứng mỗi mô hình — vượt là chặn. */
  perModelMaxBytes: 4 * 1024 * 1024,
  /** Tổng kho mô hình — vượt là cảnh báo. */
  totalTargetBytes: 32 * 1024 * 1024,
  /** Trần cứng tổng kho — vượt là chặn. */
  totalMaxBytes: 48 * 1024 * 1024,
} as const;

export type ModelSizeEntry = { key: string; bytes: number };

export type BudgetFinding = {
  level: "CHẶN" | "CẢNH";
  message: string;
};

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(2)} MiB`;
}

/** Kiểm một danh sách mô hình (khoá + dung lượng) với ngân sách. Thuần, không I/O. */
export function checkModelBudgets(
  entries: readonly ModelSizeEntry[],
  budget: typeof MODEL_BUDGET = MODEL_BUDGET,
): { totalBytes: number; findings: BudgetFinding[] } {
  const findings: BudgetFinding[] = [];
  let totalBytes = 0;

  for (const { key, bytes } of entries) {
    totalBytes += bytes;
    if (bytes > budget.perModelMaxBytes) {
      findings.push({
        level: "CHẶN",
        message: `${key}: ${formatBytes(bytes)} vượt trần cứng mỗi mô hình ${formatBytes(budget.perModelMaxBytes)} — nén Meshopt/giảm đa giác trước khi tải lên.`,
      });
    } else if (bytes > budget.perModelTargetBytes) {
      findings.push({
        level: "CẢNH",
        message: `${key}: ${formatBytes(bytes)} vượt mục tiêu mỗi mô hình ${formatBytes(budget.perModelTargetBytes)} — ghi lý do trong PR nếu giữ nguyên.`,
      });
    }
  }

  if (totalBytes > budget.totalMaxBytes) {
    findings.push({
      level: "CHẶN",
      message: `Tổng ${entries.length} mô hình ${formatBytes(totalBytes)} vượt trần tổng ${formatBytes(budget.totalMaxBytes)}.`,
    });
  } else if (totalBytes > budget.totalTargetBytes) {
    findings.push({
      level: "CẢNH",
      message: `Tổng ${entries.length} mô hình ${formatBytes(totalBytes)} vượt mục tiêu tổng ${formatBytes(budget.totalTargetBytes)}.`,
    });
  }

  return { totalBytes, findings };
}
