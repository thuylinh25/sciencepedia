import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";

import { MICRO_MODELS } from "./micro-world";
import { SITE_TOOLS } from "./site-tools";

/**
 * Thang độ sâu / lớp / kính mờ + dọn token thừa (DS-07/08/09,
 * TOOL-18/19/20, A11Y-06 — kiểm toán UX 2026-12-15, đợt P3).
 *
 * Trước đợt này: 29 bóng tùy ý, backdrop-blur 4 mức không tên,
 * z-[60]/z-[70]/z-[100] tự phát, token --sidebar-* thừa hưởng
 * shadcn không nơi dùng, khóa sky.dragHint thiếu trong cả hai
 * messages (hint hiện nguyên văn khóa), tab Công cụ không sáng ở
 * /animal-cell (IA-10 đã chuyển vào /micro-world), và 17 chỗ
 * text-[Npx] không theo cỡ chữ gốc.
 *
 * Test khoá: token thang còn đủ đúng giá trị gốc (di trú không đổi
 * diện mạo/thứ tự chồng lớp), không quay lại z-[...]/shadow-sm/
 * shadow-2xl/text-[px], sidebar không sống lại, mọi mô hình live
 * nằm dưới tiền tố họ công cụ, và khóa dịch mới đủ hai bản.
 */

const SRC_DIR = path.join(process.cwd(), "src");
const read = (rel: string) =>
  readFileSync(path.join(process.cwd(), rel), "utf8");

function listTsx(dir: string): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir)) {
    const full = path.join(dir, entry);
    if (statSync(full).isDirectory()) out.push(...listTsx(full));
    else if (entry.endsWith(".tsx")) out.push(full);
  }
  return out;
}

test("thang độ sâu 3 cấp + kính mờ + lớp còn đủ, đúng giá trị gốc", () => {
  const globals = read("src/app/globals.css");
  for (const decl of [
    "--shadow-raised: 0 1px 3px 0 rgb(0 0 0 / 0.1), 0 1px 2px -1px rgb(0 0 0 / 0.1);",
    "--shadow-floating: 0 14px 34px rgb(0 0 0 / 0.45);",
    "--shadow-overlay: 0 25px 50px -12px rgb(0 0 0 / 0.25);",
    "--blur-glass-sm: 4px;",
    "--blur-glass: 8px;",
    "--blur-glass-md: 12px;",
    "--blur-glass-xl: 24px;",
    "--z-index-scene: 1;",
    "--z-index-scene-veil: 2;",
    "--z-index-scene-overlay: 3;",
    "--z-index-stage-sheet: 30;",
    "--z-index-tab-bar: 40;",
    "--z-index-tray: 40;",
    "--z-index-header: 50;",
    "--z-index-overlay: 50;",
    "--z-index-progress: 60;",
    "--z-index-fullscreen-backdrop: 61;",
    "--z-index-fullscreen: 70;",
    "--z-index-skip-link: 100;",
  ]) {
    assert.ok(globals.includes(decl), `globals.css thiếu ${decl}`);
  }
});

test("không quay lại z-[...], shadow-sm/2xl tự phát hay text-[px]", () => {
  const offenders: string[] = [];
  for (const file of listTsx(SRC_DIR)) {
    const source = readFileSync(file, "utf8");
    const rel = path.relative(SRC_DIR, file);
    if (/\bz-\[\d+\]/.test(source)) offenders.push(`${rel}: z-[...]`);
    if (/\bshadow-(sm|2xl)\b/.test(source)) {
      offenders.push(`${rel}: shadow-sm/2xl — dùng shadow-raised/overlay`);
    }
    if (/shadow-\[0_14px_34px/.test(source)) {
      offenders.push(`${rel}: bóng pill tùy ý — dùng shadow-floating`);
    }
    if (/text-\[[\d.]+px\]/.test(source)) {
      offenders.push(`${rel}: text-[px] — dùng rem để theo cỡ chữ gốc`);
    }
  }
  assert.deepEqual(offenders, []);
});

test("DS-09: token sidebar thừa đã gỡ, thang chart còn nguyên", () => {
  const globals = read("src/app/globals.css");
  assert.ok(
    !/^\s+--(color-)?sidebar/m.test(globals),
    "token --sidebar-* không nơi dùng — đừng khai lại",
  );
  // --chart-1 đang dùng thật (quầng hero); cả thang giữ lại.
  for (let i = 1; i <= 5; i += 1) {
    assert.ok(globals.includes(`--chart-${i}:`), `thiếu --chart-${i}`);
  }
});

test("TOOL-20: mọi mô hình live nằm dưới tiền tố một công cụ registry", () => {
  // Tab Công cụ ở thanh dưới nhận diện họ theo tiền tố SITE_TOOLS.
  // Trước IA-10, /animal-cell nằm ngoài mọi tiền tố nên tab không
  // sáng; nay mô hình đã vào /micro-world/animal-cell. Bất biến:
  // không mô hình live nào được nằm ngoài họ công cụ nữa.
  for (const model of MICRO_MODELS) {
    if (model.status !== "live" || !model.href) continue;
    assert.ok(
      SITE_TOOLS.some(
        (tool) =>
          model.href === tool.href ||
          (model.href as string).startsWith(`${tool.href}/`),
      ),
      `${model.href} nằm ngoài tiền tố SITE_TOOLS — tab Công cụ sẽ không sáng`,
    );
  }
});

test("TOOL-18/19: khóa hint + disclaimer ngắn đủ cả VI lẫn EN", () => {
  for (const locale of ["vi", "en"]) {
    const messages = JSON.parse(read(`messages/${locale}.json`)) as Record<
      string,
      Record<string, string>
    >;
    for (const [ns, key] of [
      ["sky", "dragHint"],
      ["sky", "dragHintTouch"],
      ["galaxy", "disclaimerShort"],
      ["universe", "disclaimerShort"],
      ["admin", "color"],
    ] as const) {
      assert.ok(
        typeof messages[ns]?.[key] === "string" && messages[ns][key].length > 0,
        `${locale}.json thiếu ${ns}.${key}`,
      );
    }
  }
});
