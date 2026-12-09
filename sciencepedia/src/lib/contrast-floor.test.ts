import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";

/**
 * Sàn tương phản — kiểm toán UX di động 2026-12-09 (M-3, Medium #3).
 *
 * Lúc kiểm toán, census trên mã thật: `text-white/40` ×2, `/45` ×5,
 * `/50` ×9, `/55` ×11 — 27 dòng chữ đọc ở mức ≤55%, tính ra chỉ
 * 3.7–6.3:1 trên nền gần đen của các công cụ, trượt WCAG §1.4.3 ở đúng
 * các cỡ 11–12px mà chúng đang dùng (chú thích nguồn dữ liệu, số đọc ra
 * ở panel Mặt Trời, bầu trời đêm, ảnh EPIC).
 *
 * Sàn: chữ đọc (reading text) trên nền tối không mờ hơn `text-white/70`.
 * Test này giữ sàn bằng hai cách:
 *
 *   1. Tính tỉ lệ thật cho các cặp nền/mực xấu nhất đã nêu trong audit,
 *      trên đúng mã màu nền các công cụ đang dùng trong mã — `/70` phải
 *      đạt ≥7:1 ở mọi nền, và các mức cũ `/40`–`/55` phải trượt sàn
 *      (chứng minh phép tính có răng: nó phân biệt được hai phía sàn).
 *   2. Quét mọi `.tsx` trong `src/components` + `src/app`: không còn
 *      `text-white/N` với N < 70 nào ngoài bảng ICON_ALLOWLIST — những
 *      chỗ giữ lại đều là GLYPH không phải chữ (spinner `Loader2`, nút
 *      đóng chỉ có icon ×, chevron phân cách `aria-hidden`, số 404 trang
 *      trí cỡ 8xl). Bảng khớp đúng số đếm: ai biến một chỗ giữ-lại thành
 *      chữ thật, hoặc thêm một dòng chữ mờ mới, là test đỏ.
 */

/** Độ chói tương đối WCAG 2.x của một màu sRGB. */
function luminance(r: number, g: number, b: number): number {
  const channel = (v: number) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

function hexRgb(hex: string): [number, number, number] {
  return [
    Number.parseInt(hex.slice(1, 3), 16),
    Number.parseInt(hex.slice(3, 5), 16),
    Number.parseInt(hex.slice(5, 7), 16),
  ];
}

/** Tỉ lệ tương phản của chữ trắng ở độ mờ `alpha` đặt trên nền `bgHex`. */
export function whiteOnBgRatio(alpha: number, bgHex: string): number {
  const [br, bg, bb] = hexRgb(bgHex);
  const fg: [number, number, number] = [
    alpha * 255 + (1 - alpha) * br,
    alpha * 255 + (1 - alpha) * bg,
    alpha * 255 + (1 - alpha) * bb,
  ];
  const lFg = luminance(...fg);
  const lBg = luminance(br, bg, bb);
  return (lFg + 0.05) / (lBg + 0.05);
}

/**
 * Các nền gần đen thật trong mã: `#030817` nền gốc Reaction Lab,
 * `#0D1730` nền panel/header của nó, `#020617` (slate-950) panel của hệ
 * Mặt Trời/DNA, `#04060e` nền bản đồ bầu trời Aladin.
 */
const TOOL_BACKGROUNDS = ["#030817", "#0D1730", "#020617", "#04060e"];
const FLOOR_RATIO = 7;

test("text-white/70 đạt ≥7:1 trên mọi nền gần đen thật của các công cụ", () => {
  for (const bg of TOOL_BACKGROUNDS) {
    const ratio = whiteOnBgRatio(0.7, bg);
    assert.ok(
      ratio >= FLOOR_RATIO,
      `white/70 trên ${bg} chỉ đạt ${ratio.toFixed(2)}:1, dưới sàn 7:1`,
    );
  }
});

test("các mức mờ cũ của census (40–55) trượt sàn trên cùng các nền đó", () => {
  for (const bg of TOOL_BACKGROUNDS) {
    for (const alpha of [0.4, 0.45, 0.5, 0.55]) {
      const ratio = whiteOnBgRatio(alpha, bg);
      assert.ok(
        ratio < FLOOR_RATIO,
        `white/${alpha * 100} trên ${bg} đạt ${ratio.toFixed(2)}:1 — phép tính mất răng`,
      );
    }
  }
  // /60 là biên: trên #0D1730 (nền panel Reaction Lab) nó chỉ đạt ~6.97:1,
  // vẫn dưới sàn — đó là lý do chữ đọc ở /60 cũng đã được nâng lên /70.
  assert.ok(whiteOnBgRatio(0.6, "#0D1730") < FLOOR_RATIO);
});

const SRC_DIR = path.join(process.cwd(), "src");

function listTsx(dir: string): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir)) {
    const full = path.join(dir, entry);
    if (statSync(full).isDirectory()) out.push(...listTsx(full));
    else if (entry.endsWith(".tsx")) out.push(full);
  }
  return out;
}

const DIM_WHITE_RE = /text-white\/(\d+)\b/g;

/**
 * Chỗ giữ lại dưới sàn — tất cả là glyph/trang trí, không phải chữ đọc.
 * Khóa theo tệp → token → số chỗ; khớp đúng mới qua.
 */
const ICON_ALLOWLIST: Record<string, Record<string, number>> = {
  // Spinner Loader2 (icon xoay, chữ "đang tải" nằm ở phần tử khác)
  "components/climate/globe-viewer.tsx": { "50": 1 },
  "components/sky/aladin-viewer.tsx": { "60": 1 },
  "components/solar/planet-globe.tsx": { "50": 3 },
  // Nút chỉ có icon (đóng × / mũi tên), có aria-label riêng
  "components/galaxy/milky-way.tsx": { "60": 1 },
  "components/micro-world/dna/dna-experience.tsx": { "60": 2 },
  "components/solar/planet-panel.tsx": { "60": 1 },
  "components/universe/universe.tsx": { "60": 1 },
  // aladin-canvas: nút đóng chỉ-icon /50 + ChevronRight phân cách
  // breadcrumb /40 (aria-hidden)
  "components/sky/aladin-canvas.tsx": { "40": 1, "50": 1 },
  // Số "404" trang trí cỡ text-8xl ở trang not-found — không phải chữ đọc
  "app/[locale]/not-found.tsx": { "20": 1 },
};

test("không còn chữ đọc nào dưới white/70 — chỉ glyph đã khai được ở dưới sàn", () => {
  const seen = new Map<string, Map<string, number>>();
  for (const root of ["components", "app"]) {
    for (const file of listTsx(path.join(SRC_DIR, root))) {
      const counts = new Map<string, number>();
      for (const match of readFileSync(file, "utf8").matchAll(DIM_WHITE_RE)) {
        if (Number.parseInt(match[1]) < 70) {
          counts.set(match[1], (counts.get(match[1]) ?? 0) + 1);
        }
      }
      if (counts.size > 0) {
        seen.set(
          path.relative(SRC_DIR, file).split(path.sep).join("/"),
          counts,
        );
      }
    }
  }
  assert.deepEqual(
    seen,
    new Map(
      Object.entries(ICON_ALLOWLIST).map(([file, tokens]) => [
        file,
        new Map(Object.entries(tokens)),
      ]),
    ),
    "text-white dưới /70 lệch khỏi bảng giữ-lại: có chữ đọc mờ mới (cấm) hoặc một chỗ giữ-lại đã đổi (sửa bảng trong test này kèm lý do)",
  );
});
