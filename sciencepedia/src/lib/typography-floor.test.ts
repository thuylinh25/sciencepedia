import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";

/**
 * Sàn chữ — kiểm toán UX di động 2026-12-09 (H-2, Medium #3).
 *
 * Thang token khai trong `globals.css` (`@theme`): `text-meta` 11px chỉ cho
 * siêu dữ liệu, `text-label` 12px cho nhãn, `text-value` 14px cho giá trị.
 * Sàn này chỉ có nghĩa khi máy giữ nó thay người duyệt: test này quét mọi
 * component `.tsx` và đỏ khi thấy
 *
 *   (A) cỡ chữ tùy ý dưới 11px (`text-[8.5px]`, `text-[10px]`, …), hoặc
 *   (B) một dòng vừa `uppercase` vừa `tracking-*` vừa có cỡ dưới 12px —
 *       tổ hợp khó đọc nhất trên trang, nhất là chữ Việt viết hoa có dấu.
 *
 * Ngoại lệ: hai bảng LEGACY dưới đây là nợ cũ ĐO ĐƯỢC lúc sàn ra đời
 * (2026-12-09: 42 chỗ dưới 11px + 9 dòng uppercase/track ở 17 tệp, tập
 * trung ở nhãn trong canvas — hệ Mặt Trời, bầu trời đêm, lưới bảng tuần
 * hoàn — vốn là phạm vi của các mục audit riêng M-4/M-1). Bảng chỉ được
 * CO LẠI: số đếm trong mã phải bằng đúng số trong bảng, nên sửa thêm một
 * chỗ mà không sửa bảng là test đỏ, và thêm một chỗ mới ở bất cứ đâu —
 * kể cả trong tệp đã có nợ — cũng đỏ. Reaction Lab, công cụ mới nhất và
 * là ca áp dụng ngược của sàn, KHÔNG có dòng nào trong hai bảng: nó phải
 * sạch hoàn toàn.
 */

const SRC_DIR = path.join(process.cwd(), "src");
const COMPONENTS_DIR = path.join(SRC_DIR, "components");

function listTsx(dir: string): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir)) {
    const full = path.join(dir, entry);
    if (statSync(full).isDirectory()) out.push(...listTsx(full));
    else if (entry.endsWith(".tsx")) out.push(full);
  }
  return out;
}

function rel(file: string): string {
  return path.relative(COMPONENTS_DIR, file).split(path.sep).join("/");
}

const SIZE_RE = /text-\[(\d+(?:\.\d+)?)px\]/g;

function subFloorSizes(source: string): Map<string, number> {
  const counts = new Map<string, number>();
  for (const match of source.matchAll(SIZE_RE)) {
    if (Number.parseFloat(match[1]) < 11) {
      counts.set(match[1], (counts.get(match[1]) ?? 0) + 1);
    }
  }
  return counts;
}

function upperTrackedLines(source: string): number {
  let count = 0;
  for (const line of source.split("\n")) {
    if (!line.includes("uppercase") || !line.includes("tracking-")) continue;
    const sizes = [...line.matchAll(SIZE_RE)].map((m) =>
      Number.parseFloat(m[1]),
    );
    if (sizes.some((px) => px < 12)) count += 1;
  }
  return count;
}

/** Nợ cỡ dưới 11px theo tệp → theo cỡ → số chỗ. Chỉ được co lại. */
const LEGACY_SUB_FLOOR: Record<string, Record<string, number>> = {
  // SourceNote overlay (P2-3) gom ba dòng ghi công 10px của night-sky
  // về một chỗ: night-sky 5→2, tổng nợ giảm 2.
  "micro-world/dna/dna-experience.tsx": { "10": 6 },
  "micro-world/dna/dna-panel.tsx": { "10": 2 },
  "night-sky/learn-panel.tsx": { "10": 1 },
  "night-sky/night-sky.tsx": { "10": 2, "10.5": 1 }, // badge "MỚI" 9.5px đã theo chip Học chòm sao bị bỏ 2026-12-11
  "night-sky/sky-calendar.tsx": { "9.5": 1 },
  "night-sky/visible-panel.tsx": { "10.5": 2 },
  "periodic-table/periodic-tile.tsx": { "10": 5 },
  "sky/sky-map.tsx": { "10": 2 },
  "solar/scene-belts.tsx": { "10": 2 },
  "solar/scene-bodies.tsx": { "9": 2, "10": 1 },
  "universe/universe-scene.tsx": { "10": 2 },
  "universe/universe.tsx": { "10": 1 },
};

/** Nợ dòng uppercase + tracking dưới 12px theo tệp. Chỉ được co lại. */
const LEGACY_UPPER_TRACKED: Record<string, number> = {
  // Phần còn lại là nhãn trong cảnh công cụ (batch TOOL-11): DNA 10px,
  // night-sky 10,5px. Các dòng uppercase+tracking ở 11px ngoài cảnh
  // đã nâng lên text-label 12px (MOB-15/DS-05, 2026-12-15).
  "micro-world/dna/dna-experience.tsx": 2,
  "night-sky/night-sky.tsx": 1,
};

test("globals.css khai ba token thang chữ meta/label/value đúng cỡ sàn", () => {
  const css = readFileSync(path.join(SRC_DIR, "app/globals.css"), "utf8");
  assert.ok(css.includes("--text-meta: 0.6875rem"), "thiếu token text-meta 11px");
  assert.ok(css.includes("--text-label: 0.75rem"), "thiếu token text-label 12px");
  assert.ok(css.includes("--text-value: 0.875rem"), "thiếu token text-value 14px");
  assert.ok(css.includes("--text-panel: 0.8125rem"), "thiếu token text-panel 13px (DS-05)");
});

test("không component nào dùng cỡ chữ tùy ý dưới 11px ngoài nợ cũ đã khai", () => {
  const seen = new Map<string, Map<string, number>>();
  for (const file of listTsx(COMPONENTS_DIR)) {
    const counts = subFloorSizes(readFileSync(file, "utf8"));
    if (counts.size > 0) seen.set(rel(file), counts);
  }
  assert.deepEqual(
    seen,
    new Map(
      Object.entries(LEGACY_SUB_FLOOR).map(([file, sizes]) => [
        file,
        new Map(Object.entries(sizes)),
      ]),
    ),
    "cỡ dưới 11px lệch khỏi bảng nợ cũ: thêm chỗ mới (cấm) hoặc đã sửa mà chưa co bảng (sửa bảng trong test này)",
  );
});

test("không component nào viết uppercase + tracking dưới 12px ngoài nợ cũ đã khai", () => {
  const seen = new Map<string, number>();
  for (const file of listTsx(COMPONENTS_DIR)) {
    const count = upperTrackedLines(readFileSync(file, "utf8"));
    if (count > 0) seen.set(rel(file), count);
  }
  assert.deepEqual(
    seen,
    new Map(Object.entries(LEGACY_UPPER_TRACKED)),
    "dòng uppercase + tracking dưới 12px lệch khỏi bảng nợ cũ: thêm chỗ mới (cấm) hoặc đã sửa mà chưa co bảng",
  );
});

test("Reaction Lab — ca áp dụng ngược — sạch hoàn toàn cả hai sàn", () => {
  const source = readFileSync(
    path.join(COMPONENTS_DIR, "reaction-lab/reaction-lab.tsx"),
    "utf8",
  );
  assert.equal(subFloorSizes(source).size, 0, "Reaction Lab còn cỡ dưới 11px");
  assert.equal(
    upperTrackedLines(source),
    0,
    "Reaction Lab còn uppercase + tracking dưới 12px",
  );
});

test("không component nào pha cỡ lưng chừng 11–13,5px thay token (DS-05/MOB-15)", () => {
  const offenders: string[] = [];
  for (const file of listTsx(COMPONENTS_DIR)) {
    const source = readFileSync(file, "utf8");
    for (const match of source.matchAll(SIZE_RE)) {
      const px = Number.parseFloat(match[1]);
      if (px >= 11 && px <= 13.5) offenders.push(`${rel(file)}: ${match[0]}`);
    }
  }
  assert.deepEqual(
    offenders,
    [],
    "cỡ 11/11,5/12,5/13/13,5px phải về token text-meta/label/panel",
  );
});
