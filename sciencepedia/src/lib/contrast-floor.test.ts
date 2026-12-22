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

/**
 * A11Y-01/02 (kiểm toán 2026-12-15) — hai họ màu test cũ chưa canh:
 *
 *   1. Nút/badge destructive: chữ trắng trên `--destructive` chỉ
 *      3.23:1. Token đó là vai trò MỰC trên nền tối; nền nút phải dùng
 *      `--destructive-surface` đậm hơn (5.49:1). Test tính tỉ lệ thật
 *      từ token trong globals.css — đổi token là test tính lại.
 *   2. Chữ `text-muted-foreground/N`: alpha CSS trộn trong không gian
 *      sRGB. /80 đạt 4.65:1 trên `--background` nhưng chỉ 4.29:1 trên
 *      `--card` — vẫn trượt AA cho chữ nhỏ; /85 là mức đầu tiên đạt
 *      ≥4.5:1 trên cả hai nền. Sàn: chữ đọc không dưới /85; dưới sàn
 *      chỉ còn glyph trang trí khai trong bảng giữ-lại.
 */

type Oklch = [number, number, number];

function tokenOklch(css: string, name: string): Oklch {
  const match = css.match(
    new RegExp(`--${name}:\\s*oklch\\(([\\d.]+)\\s+([\\d.]+)\\s+([\\d.]+)\\)`),
  );
  assert.ok(match, `không tìm thấy token --${name} dạng oklch trong globals.css`);
  return [Number(match[1]), Number(match[2]), Number(match[3])];
}

/** oklch → linear sRGB (kẹp gamut như trình duyệt hiển thị). */
function oklchToLinear([L, C, hDeg]: Oklch): [number, number, number] {
  const h = (hDeg * Math.PI) / 180;
  const a = C * Math.cos(h);
  const b = C * Math.sin(h);
  const l_ = L + 0.3963377774 * a + 0.2158037573 * b;
  const m_ = L - 0.1055613458 * a - 0.0638541728 * b;
  const s_ = L - 0.0894841775 * a - 1.2914855480 * b;
  const l = l_ ** 3;
  const m = m_ ** 3;
  const s = s_ ** 3;
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s,
  ].map((v) => Math.min(1, Math.max(0, v))) as [number, number, number];
}

function ratioLinear(
  fg: [number, number, number],
  bg: [number, number, number],
): number {
  // Đầu vào đã là linear sRGB: độ chói là tổ hợp tuyến tính trực tiếp,
  // không giải mã gamma lần nữa như `luminance()` ở trên (nó nhận 0–255).
  const lum = ([r, g, b]: [number, number, number]) =>
    0.2126 * r + 0.7152 * g + 0.0722 * b;
  const [hi, lo] = [lum(fg), lum(bg)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

/** Trộn alpha như CSS: trong không gian sRGB, không phải linear. */
function blendAlphaSrgb(
  fg: [number, number, number],
  bg: [number, number, number],
  alpha: number,
): [number, number, number] {
  const toSrgb = (lin: number[]) =>
    lin.map((v) => (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055));
  const toLinear = (srgb: number[]) =>
    srgb.map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  const f = toSrgb(fg);
  const b = toSrgb(bg);
  return toLinear(f.map((v, i) => alpha * v + (1 - alpha) * b[i])) as [
    number,
    number,
    number,
  ];
}

const GLOBALS_CSS = readFileSync(
  path.join(SRC_DIR, "app", "globals.css"),
  "utf8",
);

test("nút destructive: chữ trên --destructive-surface đạt AA, trên --destructive thì không", () => {
  const fg = oklchToLinear(tokenOklch(GLOBALS_CSS, "destructive-foreground"));
  const surface = oklchToLinear(tokenOklch(GLOBALS_CSS, "destructive-surface"));
  const ink = oklchToLinear(tokenOklch(GLOBALS_CSS, "destructive"));
  assert.ok(
    ratioLinear(fg, surface) >= 4.5,
    `chữ trắng trên destructive-surface chỉ ${ratioLinear(fg, surface).toFixed(2)}:1`,
  );
  // Răng của phép tính: token mực cũ làm nền nút vẫn trượt — đó là lý
  // do hai vai trò phải tách token.
  assert.ok(ratioLinear(fg, ink) < 4.5);
  for (const rel of ["components/ui/button.tsx", "components/ui/badge.tsx"]) {
    const src = readFileSync(path.join(SRC_DIR, rel), "utf8");
    assert.ok(
      src.includes("bg-destructive-surface"),
      `${rel} phải dùng bg-destructive-surface cho variant destructive`,
    );
    assert.ok(
      !/\bbg-destructive(?![-\w])/.test(src),
      `${rel} còn bg-destructive trần (3.23:1)`,
    );
  }
});

test("muted-foreground: /85 đạt AA trên background và card, /70 trượt trên card", () => {
  const muted = oklchToLinear(tokenOklch(GLOBALS_CSS, "muted-foreground"));
  const background = oklchToLinear(tokenOklch(GLOBALS_CSS, "background"));
  const card = oklchToLinear(tokenOklch(GLOBALS_CSS, "card"));
  for (const [name, bg] of [
    ["background", background],
    ["card", card],
  ] as const) {
    assert.ok(
      ratioLinear(blendAlphaSrgb(muted, bg, 0.85), bg) >= 4.5,
      `muted/85 trên ${name} dưới 4.5:1`,
    );
    assert.ok(
      ratioLinear(muted, bg) >= 4.5,
      `muted nguyên trên ${name} dưới 4.5:1`,
    );
  }
  // Token sáng lên 22/12/2026 (≈ #A8B5CA) nên /80 nay đạt AA; răng của
  // sàn /85 chuyển xuống /70 — dưới mức đó chữ đọc vẫn trượt thật.
  assert.ok(
    ratioLinear(blendAlphaSrgb(muted, card, 0.7), card) < 4.5,
    "muted/70 trên card phải trượt — nếu không, sàn /85 mất răng",
  );
});

const DIM_MUTED_RE = /text-muted-foreground\/(\d+)\b/g;

/** Glyph trang trí dưới sàn /85 — không phải chữ đọc. */
const MUTED_GLYPH_ALLOWLIST: Record<string, Record<string, number>> = {
  // Chevron phân cách breadcrumb (aria-hidden)
  "components/breadcrumb.tsx": { "60": 1 },
  // Icon trang trí của trạng thái rỗng (aria-hidden)
  "components/empty-state.tsx": { "60": 1 },
};

test("không còn chữ đọc nào dưới muted/85 — chỉ glyph đã khai được ở dưới sàn", () => {
  const seen = new Map<string, Map<string, number>>();
  for (const root of ["components", "app"]) {
    for (const file of listTsx(path.join(SRC_DIR, root))) {
      const counts = new Map<string, number>();
      for (const match of readFileSync(file, "utf8").matchAll(DIM_MUTED_RE)) {
        if (Number.parseInt(match[1]) < 85) {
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
      Object.entries(MUTED_GLYPH_ALLOWLIST).map(([file, tokens]) => [
        file,
        new Map(Object.entries(tokens)),
      ]),
    ),
    "text-muted-foreground dưới /85 lệch khỏi bảng giữ-lại: có chữ đọc mờ mới (cấm) hoặc một chỗ giữ-lại đã đổi (sửa bảng trong test này kèm lý do)",
  );
});
