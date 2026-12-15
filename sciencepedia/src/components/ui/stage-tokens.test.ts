import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";

/**
 * Token sân khấu tối (DS-01/DS-02, kiểm toán UX 2026-12-15).
 *
 * Vùng công cụ từng sống ngoài hệ token: mỗi công cụ tự pha hex
 * riêng cho cùng một vai trò. Đợt này khai bộ `--stage-*` trong
 * globals.css với giá trị BẰNG ĐÚNG màu shell-kit/night-sky/
 * reaction-lab đang dùng (di trú không đổi diện mạo), thêm tông
 * `stage`/`stage-ghost` cho Button và `tone="stage"` cho Chip.
 *
 * Test khoá ba điều: token còn đủ và đúng giá trị gốc, shell-kit
 * không quay lại hex cứng, và các cặp mực/nền của sân khấu đạt sàn
 * tương phản — đổi tông sau này phải qua được sàn này.
 */

const read = (rel: string) =>
  readFileSync(path.join(process.cwd(), rel), "utf8");

const STAGE_TOKENS: Record<string, string> = {
  "--stage-bg": "#020617",
  "--stage-bar": "#0d1730",
  "--stage-panel": "#0f172a",
  "--stage-deep": "#030817",
  "--stage-border": "rgb(255 255 255 / 0.1)",
  "--stage-fg": "#f1f5f9",
  "--stage-muted": "rgb(255 255 255 / 0.7)",
  "--stage-accent": "#ffd84d",
  "--stage-accent-ink": "#1a1602",
  "--stage-violet": "#a78bfa",
  "--stage-violet-fg": "#d9cfff",
  "--stage-violet-ink": "#160b2e",
  // Đợt 2 (DS-01 phần dư): thang chữ phụ = slate-200/300/400/500 cũ,
  // nền không gian sâu của Ngân Hà (#04060e) và Vũ trụ/Zoom (#02030a).
  "--stage-soft": "#e2e8f0",
  "--stage-dim": "#cbd5e1",
  "--stage-faint": "#94a3b8",
  "--stage-ghost": "#64748b",
  "--stage-void": "#04060e",
  "--stage-abyss": "#02030a",
  "--stage-space": "#05070f",
  // Đợt 3 (DS-01 phần dư P3): màu giao diện lặp lại ở panel bầu
  // trời đêm / bảng tuần hoàn / atlas.
  "--stage-accent-deep": "#f0be2e",
  "--stage-accent-soft": "#ffe9a8",
  "--stage-success-soft": "#7ee2a0",
  "--stage-steel": "#b9c6de",
  "--stage-ink": "#040814",
  "--stage-ink-deep": "#04081a",
  "--stage-popover": "#0b1530",
  "--stage-atlas": "#05070a",
  "--stage-selected": "#1e2c4f",
};

test("token --stage-* còn đủ, đúng giá trị màu gốc, và có utility Tailwind", () => {
  const globals = read("src/app/globals.css");
  for (const [token, value] of Object.entries(STAGE_TOKENS)) {
    assert.ok(
      globals.includes(`${token}: ${value};`),
      `globals.css thiếu ${token}: ${value}`,
    );
    const utility = `--color-${token.slice(2)}: var(${token});`;
    assert.ok(globals.includes(utility), `globals.css thiếu ${utility}`);
  }
});

test("shell-kit dùng token sân khấu, không hex cứng", () => {
  const kit = read("src/components/tools/shell-kit.tsx");
  for (const cls of [
    "bg-stage-panel/70",
    "bg-stage-bg",
    "text-stage-fg",
    "bg-stage-bar/85",
    "bg-stage-panel/85",
    "bg-stage-deep",
    "border-stage-border",
  ]) {
    assert.ok(kit.includes(cls), `shell-kit thiếu lớp token ${cls}`);
  }
  assert.ok(
    !/#[0-9a-fA-F]{6}\b/.test(kit),
    "shell-kit không được quay lại hex cứng — dùng token --stage-*",
  );
});

test("Button/Chip có tông stage dùng token", () => {
  const button = read("src/components/ui/button.tsx");
  assert.ok(button.includes("bg-stage-accent text-stage-accent-ink"));
  assert.ok(button.includes('"stage-ghost"'));
  const chip = read("src/components/ui/chip.tsx");
  assert.ok(chip.includes('tone?: "default" | "stage"'));
  assert.ok(chip.includes("border-stage-accent bg-stage-accent/15"));
});

function luminance(hex: string): number {
  const channel = (v: number) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  const [r, g, b] = [1, 3, 5].map((i) =>
    Number.parseInt(hex.slice(i, i + 2), 16),
  );
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

function ratio(fg: string, bg: string): number {
  const [l1, l2] = [luminance(fg), luminance(bg)].sort((a, b) => b - a);
  return (l1 + 0.05) / (l2 + 0.05);
}

test("cặp mực/nền sân khấu đạt sàn tương phản", () => {
  // Chữ chính trên mọi nền sân khấu: sàn 7:1 như contrast-floor.
  for (const bg of ["#020617", "#0d1730", "#0f172a", "#030817"]) {
    assert.ok(
      ratio("#f1f5f9", bg) >= 7,
      `stage-fg trên ${bg} chỉ đạt ${ratio("#f1f5f9", bg).toFixed(2)}:1`,
    );
  }
  // Mực trên nền nhấn (nút stage): AA 4.5:1.
  assert.ok(ratio("#1a1602", "#ffd84d") >= 4.5);
  assert.ok(ratio("#160b2e", "#a78bfa") >= 4.5);
  assert.ok(ratio("#d9cfff", "#0d1730") >= 4.5);
});

test("thang chữ phụ stage đạt AA trên mọi nền sân khấu", () => {
  const backgrounds = [
    "#020617",
    "#0d1730",
    "#0f172a",
    "#030817",
    "#04060e",
    "#02030a",
  ];
  // soft/dim là chữ phụ chính: sàn 7:1 như chữ chính.
  for (const fg of ["#e2e8f0", "#cbd5e1"]) {
    for (const bg of backgrounds) {
      assert.ok(
        ratio(fg, bg) >= 7,
        `${fg} trên ${bg} chỉ đạt ${ratio(fg, bg).toFixed(2)}:1`,
      );
    }
  }
  // faint là chú thích nhỏ: sàn AA 4.5:1. ghost chỉ dùng cho nhãn
  // trang trí/tiêu đề nhóm in hoa — khoá tối thiểu 3:1 để không trôi
  // xuống mức không đọc được.
  for (const bg of backgrounds) {
    assert.ok(
      ratio("#94a3b8", bg) >= 4.5,
      `stage-faint trên ${bg} chỉ đạt ${ratio("#94a3b8", bg).toFixed(2)}:1`,
    );
    assert.ok(
      ratio("#64748b", bg) >= 3,
      `stage-ghost trên ${bg} chỉ đạt ${ratio("#64748b", bg).toFixed(2)}:1`,
    );
  }
});
